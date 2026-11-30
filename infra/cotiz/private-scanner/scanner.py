#!/usr/bin/env python3
"""COTIZ private file scanner. Raw bytes in, authenticated digest-bound verdict out."""
import hashlib
import hmac
import json
import os
import socket
import ssl
import struct
import threading
import time
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer

LIMIT = 5 * 1024 * 1024
MIME = {"image/jpeg": b"\xff\xd8\xff", "image/png": b"\x89PNG\r\n\x1a\n", "application/pdf": b"%PDF-"}

def scan_clamd(data, path, seconds=12):
    deadline = time.monotonic() + seconds
    with socket.socket(socket.AF_UNIX, socket.SOCK_STREAM) as conn:
        def bound():
            remaining = deadline - time.monotonic()
            if remaining <= 0:
                raise TimeoutError("scan deadline")
            conn.settimeout(remaining)
        bound()
        conn.connect(path)
        bound()
        conn.sendall(b"zINSTREAM\0")
        for i in range(0, len(data), 65536):
            chunk = data[i:i + 65536]
            bound()
            conn.sendall(struct.pack("!I", len(chunk)) + chunk)
        bound()
        conn.sendall(b"\0" * 4)
        response = bytearray()
        while b"\0" not in response and len(response) < 2048:
            bound()
            chunk = conn.recv(512)
            if not chunk:
                break
            response.extend(chunk)
        verdict = bytes(response)
        if verdict == b"stream: OK\0":
            return True
        if verdict.startswith(b"stream: ") and verdict.endswith(b" FOUND\0") and verdict.count(b"\0") == 1:
            return False
        raise RuntimeError("unrecognized scanner verdict")

class ScannerServer(ThreadingHTTPServer):
    daemon_threads = True
    request_queue_size = 8
    def __init__(self, address, token, socket_path, tls_context):
        super().__init__(address, ScannerHandler)
        self.token = token
        self.socket_path = socket_path
        self.tls_context = tls_context
        self.slots = threading.BoundedSemaphore(4)
    def get_request(self):
        sock, addr = self.socket.accept()
        sock.settimeout(5)
        return self.tls_context.wrap_socket(sock, server_side=True, do_handshake_on_connect=False), addr
    def process_request(self, request, client_address):
        if not self.slots.acquire(blocking=False):
            self.shutdown_request(request)
            return
        try:
            super().process_request(request, client_address)
        except BaseException:
            self.slots.release()
            raise
    def process_request_thread(self, request, client_address):
        try:
            super().process_request_thread(request, client_address)
        finally:
            self.slots.release()
    def handle_error(self, request, client_address):
        # Never log request bodies, bearer tokens, or document paths.
        pass

class ScannerHandler(BaseHTTPRequestHandler):
    protocol_version = "HTTP/1.0"
    def log_message(self, *args):
        pass
    def send_json(self, status, data):
        body = json.dumps(data, separators=(",", ":")).encode()
        self.send_response(status)
        self.send_header("Content-Type", "application/json")
        self.send_header("Cache-Control", "no-store")
        self.send_header("X-Content-Type-Options", "nosniff")
        self.send_header("Content-Length", str(len(body)))
        self.send_header("Connection", "close")
        self.end_headers()
        self.wfile.write(body)
    def do_POST(self):
        if self.path != "/scan":
            return self.send_json(404, {"clean": False})
        auth = self.headers.get_all("Authorization") or []
        if len(auth) != 1 or not hmac.compare_digest(auth[0].encode(), ("Bearer " + self.server.token).encode()):
            return self.send_json(401, {"clean": False})
        lengths = self.headers.get_all("Content-Length") or []
        if self.headers.get("Transfer-Encoding") or len(lengths) != 1 or not lengths[0].isascii() or not lengths[0].isdigit() or len(lengths[0]) > 8:
            return self.send_json(400, {"clean": False})
        size = int(lengths[0])
        if not 0 < size <= LIMIT:
            return self.send_json(413, {"clean": False})
        types = self.headers.get_all("Content-Type") or []
        if len(types) != 1 or types[0] not in MIME or self.headers.get("Content-Encoding"):
            return self.send_json(415, {"clean": False})
        mime = types[0]
        deadline = time.monotonic() + 5
        data = bytearray()
        try:
            while len(data) < size:
                remaining = deadline - time.monotonic()
                if remaining <= 0:
                    raise TimeoutError()
                self.connection.settimeout(remaining)
                chunk = self.rfile.read1(min(65536, size - len(data)))
                if not chunk:
                    raise ValueError("truncated")
                data.extend(chunk)
        except (OSError, ValueError):
            return self.send_json(400, {"clean": False})
        if not data.startswith(MIME[mime]):
            return self.send_json(415, {"clean": False})
        try:
            clean = scan_clamd(data, self.server.socket_path)
        except (OSError, RuntimeError):
            return self.send_json(503, {"clean": False})
        self.connection.settimeout(5)
        if not clean:
            return self.send_json(422, {"clean": False})
        return self.send_json(200, {"clean": True, "engine": "clamav", "sha256": hashlib.sha256(data).hexdigest(), "bytes": len(data)})

def main():
    token = os.environ["COTIZ_SCANNER_TOKEN"]
    if len(token) < 32 or any(ch.isspace() for ch in token):
        raise SystemExit("invalid scanner credential")
    tls = ssl.SSLContext(ssl.PROTOCOL_TLS_SERVER)
    tls.minimum_version = ssl.TLSVersion.TLSv1_2
    tls.load_cert_chain(os.environ["COTIZ_SCANNER_CERT"], os.environ["COTIZ_SCANNER_KEY"])
    host = os.environ.get("COTIZ_SCANNER_BIND", "127.0.0.1")
    port = int(os.environ.get("COTIZ_SCANNER_PORT", "8443"))
    with ScannerServer((host, port), token, os.environ.get("COTIZ_CLAMD_SOCKET", "/run/clamav/clamd.ctl"), tls) as server:
        server.serve_forever()

if __name__ == "__main__":
    main()
