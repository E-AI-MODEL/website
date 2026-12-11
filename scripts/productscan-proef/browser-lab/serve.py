from http.server import ThreadingHTTPServer,SimpleHTTPRequestHandler
class Static(SimpleHTTPRequestHandler):
    def end_headers(self):
        self.send_header('Cross-Origin-Opener-Policy','same-origin')
        self.send_header('Cross-Origin-Embedder-Policy','require-corp')
        self.send_header('Content-Security-Policy',"default-src 'none'; script-src 'self' 'wasm-unsafe-eval'; connect-src 'self'; worker-src 'self' blob:; img-src 'self' blob: data:; style-src 'self'")
        self.send_header('Referrer-Policy','no-referrer')
        super().end_headers()
ThreadingHTTPServer(('127.0.0.1',8766),Static).serve_forever()
