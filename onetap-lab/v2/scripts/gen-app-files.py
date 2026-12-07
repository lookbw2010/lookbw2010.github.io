#!/usr/bin/env python3
"""반반 V2 — apps/ 폴더 파일 목록 생성기

어드민의 [ZIP] 버튼은 브라우저에서 폴더 목록을 읽을 수 없어서,
apps/{slug}/ 아래 실제 파일 경로를 이 스크립트로 미리 뽑아 둡니다.

    python3 onetap-lab/v2/scripts/gen-app-files.py

출력: onetap-lab/v2/assets/banban-app-files.js
      window.BANBAN_APP_FILES = { "typopop": ["index.html", ...], ... }

플레이 폴더에 파일을 추가·삭제하면 이 스크립트를 다시 실행하고 커밋하세요.
"""
import json
import pathlib

HERE = pathlib.Path(__file__).resolve().parent
V2 = HERE.parent
APPS = V2 / "apps"
OUT = V2 / "assets" / "banban-app-files.js"

SKIP_NAMES = {".DS_Store", "Thumbs.db", ".gitkeep"}


def main():
    mapping = {}
    for folder in sorted(p for p in APPS.iterdir() if p.is_dir()):
        files = []
        for path in sorted(folder.rglob("*")):
            if not path.is_file():
                continue
            if path.name in SKIP_NAMES or path.name.startswith("."):
                continue
            files.append(path.relative_to(folder).as_posix())
        if files:
            mapping[folder.name] = files

    body = (
        "/* 반반(BANBAN) V2 — apps/ 폴더 파일 목록 (자동 생성)\n"
        "   생성: python3 onetap-lab/v2/scripts/gen-app-files.py\n"
        "   어드민 [ZIP] 버튼이 이 목록으로 apps/{slug}/ 원본 파일을 묶습니다.\n"
        "   플레이 폴더에 파일을 추가·삭제하면 이 스크립트를 다시 실행하세요. */\n"
        "window.BANBAN_APP_FILES = "
        + json.dumps(mapping, ensure_ascii=False, indent=2, sort_keys=True)
        + ";\n"
    )
    OUT.write_text(body, encoding="utf-8")
    total = sum(len(v) for v in mapping.values())
    print(f"{OUT.relative_to(V2)} — {len(mapping)}개 플레이 · {total}개 파일")


if __name__ == "__main__":
    main()
