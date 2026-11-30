#!/usr/bin/env python3
"""Run on a disposable CI runner only. Synthetic signature, no malware or member data."""
import hashlib
import http.client
import json
import os
from pathlib import Path
import secrets
import ssl
import subprocess
import tempfile
import threading
import time
import unittest
from scanner import ScannerServer, LIMIT

MARKER = b"COTIZ_SYNTHETIC_BLOCKED_FILE_TEST_ONLY_20261130"
CLEAN = b"%PDF-1.4\n1 0 obj\n<< /Type /Catalog >>\nendobj\n%%EOF\n"

class ScannerTest(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.tmp = tempfile.TemporaryDirectory(prefix="cotiz-scanner-")
        d = Path(cls.tmp.name)
        db = d / "db"
        db.mkdir()
        (db / "fixture.ndb").write_text("Cotiz.Fixture.Block:0:*:" + MARKER.hex() + "\n")
        cls.sock = str(d / "clamd.sock")
        config = d / "clamd.conf"
        config.write_text(f"Foreground yes\nDatabaseDirectory {db}\nLocalSocket {cls.sock}\nStreamMaxLength 5M\nMaxFileSize 5M\nMaxScanSize 25M\nAlertExceedsMax yes\nMaxThreads 2\n")
        cls.clamd = subprocess.Popen(["clamd", "--config-file=" + str(config)], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
        for _ in range(100):
            if Path(cls.sock).exists():
                break
            if cls.clamd.poll() is not None:
                raise RuntimeError("clamd startup failed")
            time.sleep(.1)
        else:
            raise RuntimeError("clamd socket unavailable")
        cert, key = d / "cert.pem", d / "key.pem"
        subprocess.run(["openssl", "req", "-x509", "-nodes", "-newkey", "rsa:2048", "-days", "1", "-subj", "/CN=localhost", "-addext", "subjectAltName=DNS:localhost", "-keyout", str(key), "-out", str(cert)], check=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
        tls = ssl.SSLContext(ssl.PROTOCOL_TLS_SERVER)
        tls.minimum_version = ssl.TLSVersion.TLSv1_2
        tls.load_cert_chain(cert, key)
        cls.cert = str(cert)
        cls.context = ssl.create_default_context(cafile=cls.cert)
        cls.token = secrets.token_hex(32)
        cls.server = ScannerServer(("127.0.0.1", 0), cls.token, cls.sock, tls)
        cls.thread = threading.Thread(target=cls.server.serve_forever, daemon=True)
        cls.thread.start()
    @classmethod
    def tearDownClass(cls):
        cls.server.shutdown()
        cls.server.server_close()
        cls.clamd.terminate()
        cls.clamd.wait(timeout=10)
        cls.tmp.cleanup()
    def post(self, data, mime="application/pdf", token=None, length=None):
        conn = http.client.HTTPSConnection("localhost", self.server.server_port, context=self.context, timeout=20)
        try:
            conn.request("POST", "/scan", body=data, headers={"Authorization": "Bearer " + (self.token if token is None else token), "Content-Type": mime, "Content-Length": str(len(data) if length is None else length)})
            r = conn.getresponse()
            return r.status, json.loads(r.read())
        finally:
            conn.close()
    def test_01_clean_real_engine_and_integrity(self):
        status, verdict = self.post(CLEAN)
        self.assertEqual(status, 200)
        self.assertEqual(verdict, {"clean": True, "engine": "clamav", "sha256": hashlib.sha256(CLEAN).hexdigest(), "bytes": len(CLEAN)})
    def test_02_detect_synthetic_signature(self):
        status, verdict = self.post(CLEAN + MARKER)
        self.assertEqual(status, 422)
        self.assertEqual(verdict, {"clean": False})
    def test_03_auth_type_size(self):
        self.assertEqual(self.post(CLEAN, token="wrong")[0], 401)
        self.assertEqual(self.post(b"not a pdf")[0], 415)
        self.assertEqual(self.post(CLEAN, mime="text/plain")[0], 415)
        self.assertEqual(self.post(b"", length=LIMIT+1)[0], 413)
    def test_04_scanner_outage_fail_closed(self):
        previous = self.server.socket_path
        self.server.socket_path = previous + ".missing"
        try:
            self.assertEqual(self.post(CLEAN), (503, {"clean": False}))
        finally:
            self.server.socket_path = previous

if __name__ == "__main__":
    import sys
    if len(sys.argv) == 3 and sys.argv[1] == "--serve-fixture":
        import signal
        ScannerTest.setUpClass()
        try:
            def terminate(signum, frame):
                raise SystemExit(0)
            signal.signal(signal.SIGTERM, terminate)
            ready = Path(sys.argv[2])
            fd = os.open(ready, os.O_WRONLY | os.O_CREAT | os.O_EXCL, 0o600)
            with os.fdopen(fd, "w") as f:
                json.dump({"url": "https://localhost:" + str(ScannerTest.server.server_port) + "/scan", "token": ScannerTest.token, "ca": ScannerTest.cert}, f)
            while True:
                time.sleep(1)
        finally:
            ScannerTest.tearDownClass()
    else:
        unittest.main(verbosity=2)
