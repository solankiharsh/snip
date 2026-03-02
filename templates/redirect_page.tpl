<html prefix="og: http://ogp.me/ns#">
<head>
	<meta charset="utf-8">
	<title>{{ if .Title }}{{ .Title | html }}{{ else }}Redirect{{ end }}</title>
	{{- if .OGTags }}
	{{- range .OGTags }}
	<meta property="{{ .Property | html }}" content="{{ .Content | html }}" />
	{{- end}}
	{{- end}}
	<meta http-equiv="refresh" content="0;url={{ .URL | html }}">
</head>
<body>
	<p>Redirecting...</p>
	<a href="{{ .URL | html }}">Click here if you are not redirected</a>
</body>
</html>
