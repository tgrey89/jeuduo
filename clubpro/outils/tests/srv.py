import http.server,os,sys
R={'/three.module.min.js':'/home/claude/test/t170/package/build/three.module.min.js','/preview.html':'/home/claude/test/preview.html'}
class H(http.server.SimpleHTTPRequestHandler):
    def translate_path(s,p):
        p=p.split('?')[0];return R.get(p,'/home/claude/proclub'+p)
    def log_message(s,*a):pass
    def end_headers(s):s.send_header('Cache-Control','no-store');super().end_headers()
http.server.ThreadingHTTPServer(('127.0.0.1',8123),H).serve_forever()
