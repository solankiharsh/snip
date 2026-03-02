package redis

import (
	"crypto/sha256"
	"encoding/json"
	"fmt"
	"strings"
	"time"

	"github.com/gomodule/redigo/redis"
	"gitlab.zerodha.tech/commons/lil/store"
)

// Store represents redis session store for simple sessions.
// Each session is stored as redis hashmap.
type Store struct {
	// Prefix for session id.
	idPrefix  string
	urlPrefix string
	// Redis pool
	pool *redis.Pool
}

const (
	defaultIDPrefix  = "LIL:ID:"
	defaultURLPrefix = "LIL:URL:"
	linksIndexKey    = "LIL:LINKS:INDEX" // Set of all link IDs
)

// New creates a new in-memory store instance
func New(pool *redis.Pool) *Store {
	return &Store{
		pool:      pool,
		idPrefix:  defaultIDPrefix,
		urlPrefix: defaultURLPrefix,
	}
}

// sha256Hash generates a SHA-256 hash of the input string.
// SHA-256 is used instead of MD5 for better collision resistance
// and compliance with modern security standards.
func (s *Store) sha256Hash(val string) string {
	hash := sha256.Sum256([]byte(val))
	return fmt.Sprintf("%x", hash)
}

func (s *Store) idKey(url string) string {
	return fmt.Sprintf("%s%s", s.idPrefix, s.sha256Hash(url))
}

func (s *Store) urlKey(url string) string {
	return fmt.Sprintf("%s%s", s.urlPrefix, s.sha256Hash(url))
}

// Get retrives full url for given short url it exists else send ErrNotFound.
func (s *Store) Get(id string) (string, *store.Meta, error) {
	conn := s.pool.Get()
	defer conn.Close()
	// Try to get with created_at first (for newer entries)
	vals, err := redis.Values(conn.Do("HMGET", s.idKey(id), "url", "meta", "created_at"))
	if err != nil {
		return "", nil, err
	}
	var (
		url       string
		metaJSON  []byte
		createdAt interface{} // Use interface{} to handle missing field gracefully
	)
	if _, err := redis.Scan(vals, &url, &metaJSON, &createdAt); err != nil {
		return "", nil, err
	}
	if url == "" {
		return "", nil, store.ErrNotFound
	}
	meta := &store.Meta{}
	if len(metaJSON) > 0 {
		if err := json.Unmarshal(metaJSON, meta); err != nil {
			return "", nil, fmt.Errorf("couldn't unmarshal meta: %v", err)
		}
	}
	// created_at is stored but not returned in Get (only used in ListAll)
	return url, meta, nil
}

// GetID retrives short url from a long url if it exists else send ErrNotFound.
func (s *Store) GetID(url string) (string, error) {
	conn := s.pool.Get()
	defer conn.Close()
	v, err := redis.String(conn.Do("GET", s.urlKey(url)))
	if err == redis.ErrNil {
		return "", store.ErrNotFound
	} else if err != nil {
		return "", err
	}
	return v, nil
}

// Set stores full url against short url (stores reverse map if needed).
func (s *Store) Set(id string, url string, meta *store.Meta) error {
	metaJSON, err := json.Marshal(meta)
	if err != nil {
		return fmt.Errorf("couldn't unmarshal meta: %v", err)
	}
	conn := s.pool.Get()
	defer conn.Close()

	// Get current time for created_at
	createdAt := time.Now().Unix()

	conn.Send("MULTI")
	// Store full url, meta, and created_at in hashmap.
	conn.Send("HMSET", s.idKey(id), "url", url, "meta", metaJSON, "created_at", createdAt)
	// Store a reverse map of full url and id.
	conn.Send("SET", s.urlKey(url), id)
	// Add to links index (only if not a shortcut starting with "go/")
	if !strings.HasPrefix(id, "go/") {
		conn.Send("SADD", linksIndexKey, id)
	}
	rep, err := redis.Values(conn.Do("EXEC"))
	// Check if there are any errors.
	for _, r := range rep {
		if _, ok := r.(redis.Error); ok {
			return err
		}
	}
	return nil
}

// Del removes shorturl and fullurl map.
func (s *Store) Del(id string) error {
	url, _, err := s.Get(id)
	if err != nil {
		return err
	}
	conn := s.pool.Get()
	defer conn.Close()
	conn.Send("MULTI")
	conn.Send("DEL", s.idKey(id))
	conn.Send("DEL", s.urlKey(url))
	// Remove from links index
	conn.Send("SREM", linksIndexKey, id)
	rep, err := redis.Values(conn.Do("EXEC"))
	// Check if there are any errors.
	for _, r := range rep {
		if _, ok := r.(redis.Error); ok {
			return err
		}
	}
	return nil
}

// ListAll retrieves all links (excluding shortcuts that start with "go/")
func (s *Store) ListAll() ([]store.Link, error) {
	conn := s.pool.Get()
	defer conn.Close()

	// Get all link IDs from the index
	ids, err := redis.Strings(conn.Do("SMEMBERS", linksIndexKey))
	if err != nil {
		return nil, err
	}

	var links []store.Link
	for _, id := range ids {
		// Skip shortcuts (those starting with "go/")
		if strings.HasPrefix(id, "go/") {
			continue
		}

		// Get URL, metadata, and created_at
		vals, err := redis.Values(conn.Do("HMGET", s.idKey(id), "url", "meta", "created_at"))
		if err != nil {
			continue // Skip this link if there's an error
		}

		var (
			url       string
			metaJSON  []byte
			createdAt int64
		)
		if _, err := redis.Scan(vals, &url, &metaJSON, &createdAt); err != nil {
			continue
		}

		if url == "" {
			continue
		}

		meta := &store.Meta{}
		if len(metaJSON) > 0 {
			if err := json.Unmarshal(metaJSON, meta); err != nil {
				// Continue even if meta unmarshal fails
				meta = &store.Meta{}
			}
		}

		// Use stored created_at, or current time if not set
		if createdAt == 0 {
			createdAt = time.Now().Unix()
		}

		links = append(links, store.Link{
			ID:        id,
			URL:       url,
			ShortURL:  id, // The short URL is just the ID
			Title:     meta.Title,
			CreatedAt: createdAt,
		})
	}

	return links, nil
}
