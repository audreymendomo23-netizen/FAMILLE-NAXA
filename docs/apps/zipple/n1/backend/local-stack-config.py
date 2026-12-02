#!/usr/bin/env python3
"""Configure a disposable ZIPPLE CI stack; never mutate a linked/hosted project."""
import hashlib
import os
import pathlib
import re
import socket
import sys
import tomllib
import urllib.parse

PORT_KEYS = {
    ("api", "port"), ("db", "port"), ("db", "shadow_port"),
    ("db.pooler", "port"), ("studio", "port"), ("inbucket", "port"),
    ("inbucket", "smtp_port"), ("inbucket", "pop3_port"),
    ("edge_runtime", "inspector_port"), ("analytics", "port"),
}

def configure(path, kind, suite, attempt):
    if kind not in {"n1", "business"} or not re.fullmatch(r"[a-z0-9-]{1,40}", suite):
        raise ValueError("invalid stack identity")
    if not re.fullmatch(r"[1-3]", attempt):
        raise ValueError("invalid retry attempt")
    identity = ":".join([os.environ["GITHUB_RUN_ID"], os.environ["GITHUB_RUN_ATTEMPT"],
                         kind, suite, attempt])
    project = "zipple-" + kind + "-" + hashlib.sha256(identity.encode()).hexdigest()[:12]
    text = path.read_text(encoding="utf-8")
    config = tomllib.loads(text)
    required = {("api", "port"), ("db", "port"), ("db", "shadow_port"), ("edge_runtime", "inspector_port")}
    chosen = {}
    sockets = []
    try:
        section = ""
        lines = []
        for line in text.splitlines(keepends=True):
            match = re.match(r"^\[([a-z_.]+)\]\s*$", line)
            if match:
                section = match[1]
            if re.match(r"^project_id\s*=", line):
                line = 'project_id = "' + project + '"\n'
            match = re.match(r"^(\s*)([a-z_]+)(\s*=\s*)(\d+)([^\n]*)(\n?)$", line)
            if match and (section, match[2]) in PORT_KEYS:
                key = (section, match[2])
                if key in chosen:
                    raise ValueError("duplicate port key")
                sock = socket.socket(socket.AF_INET, socket.SOCK_STREAM)
                try:
                    sock.bind(("0.0.0.0", 0))
                except BaseException:
                    sock.close()
                    raise
                sockets.append(sock)
                port = sock.getsockname()[1]
                chosen[key] = port
                line = match[1] + match[2] + match[3] + str(port) + match[5] + match[6]
            lines.append(line)
        updated = "".join(lines)
        actual = tomllib.loads(updated)
        if not required <= set(chosen) or len(set(chosen.values())) != len(chosen):
            raise ValueError("missing or duplicate local ports")
        if actual["project_id"] != project or actual["db"]["major_version"] != 17:
            raise ValueError("unexpected local project configuration")
        for (section, key), port in chosen.items():
            obj = actual
            for part in section.split("."):
                obj = obj[part]
            if obj[key] != port:
                raise ValueError("local port mismatch")
        path.write_text(updated, encoding="utf-8")
        print("ZIPPLE_LOCAL_STACK", project, "api", chosen[("api", "port")], "db", chosen[("db", "port")])
    finally:
        for sock in sockets:
            sock.close()

def verify(path, envfile):
    config = tomllib.loads(path.read_text(encoding="utf-8"))
    if not re.fullmatch(r"zipple-(n1|business)-[0-9a-f]{12}", config["project_id"]):
        raise ValueError("not a disposable ZIPPLE project")
    values = {}
    for line in envfile.read_text(encoding="utf-8").splitlines():
        if "=" not in line:
            continue
        key, value = line.split("=", 1)
        if key in {"API_URL", "DB_URL"}:
            if key in values:
                raise ValueError("duplicate endpoint")
            values[key] = value.strip().strip('"').strip("'")
    for name, section, schemes in [("API_URL", "api", {"http"}), ("DB_URL", "db", {"postgresql", "postgres"})]:
        url = urllib.parse.urlsplit(values[name])
        if url.hostname not in {"127.0.0.1", "localhost"} or url.scheme not in schemes or url.port != config[section]["port"]:
            raise ValueError("nonlocal or mismatched endpoint: " + name)
    print("ZIPPLE_LOCAL_ENDPOINTS_VERIFIED")

if __name__ == "__main__":
    if sys.argv[1] == "configure" and len(sys.argv) == 6:
        configure(pathlib.Path(sys.argv[2]), *sys.argv[3:])
    elif sys.argv[1] == "verify" and len(sys.argv) == 4:
        verify(pathlib.Path(sys.argv[2]), pathlib.Path(sys.argv[3]))
    else:
        raise SystemExit("usage: configure config.toml kind suite attempt | verify config.toml envfile")
