from __future__ import annotations

import os
import re
import sqlite3
from contextlib import closing
from datetime import datetime
from pathlib import Path


ROOT = Path(__file__).resolve().parents[1]
BACKUP_DIR = ROOT / "backups"
KEEP_BACKUPS = 30


def database_path() -> Path:
    env_file = ROOT / ".env"
    url = os.environ.get("DATABASE_URL", "")
    if not url and env_file.exists():
        match = re.search(r'^\s*DATABASE_URL\s*=\s*["\']?([^"\'\r\n]+)', env_file.read_text(encoding="utf-8-sig"), re.MULTILINE)
        url = match.group(1).strip() if match else ""
    if not url.startswith("file:"):
        raise RuntimeError("DATABASE_URL SQLite file yolu olmalı.")
    raw_path = url[5:].split("?", 1)[0]
    source = Path(raw_path)
    if not source.is_absolute():
        source = ROOT / "prisma" / source
    source = source.resolve()
    if not source.is_file():
        raise FileNotFoundError(f"Veritabanı dosyası bulunamadı: {source}")
    return source


def main() -> None:
    source_path = database_path()
    BACKUP_DIR.mkdir(parents=True, exist_ok=True)
    for stale_file in BACKUP_DIR.glob("agackabugu-*.db.tmp"):
        stale_file.unlink()
    stamp = datetime.now().astimezone().strftime("%Y%m%d-%H%M%S-%f")
    target_path = BACKUP_DIR / f"agackabugu-{stamp}.db"
    temporary_path = target_path.with_suffix(".db.tmp")
    temporary_path.unlink(missing_ok=True)
    try:
        with closing(sqlite3.connect(source_path, timeout=30)) as source, closing(sqlite3.connect(temporary_path, timeout=30)) as target:
            source.backup(target)
            check = target.execute("PRAGMA integrity_check").fetchone()
            if not check or check[0] != "ok":
                raise RuntimeError(f"Yedek bütünlük kontrolü başarısız: {check}")
        temporary_path.replace(target_path)
    except Exception:
        temporary_path.unlink(missing_ok=True)
        raise
    backups = sorted(BACKUP_DIR.glob("agackabugu-*.db"), key=lambda item: item.stat().st_mtime, reverse=True)
    for old_backup in backups[KEEP_BACKUPS:]:
        old_backup.unlink()
    print(f"Yedek hazır: {target_path}")


if __name__ == "__main__":
    main()
