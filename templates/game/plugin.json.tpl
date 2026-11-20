{
  "id": "{{id}}",
  "name": "{{name}}",
  "version": "0.1.0",
  "description": "（一句话：这个小游戏怎么玩。写给用户看，短句口语，照 docs/wording.md）",
  "uses": ["休息"],
  "group": "小游戏",
  "icon": "web/icon.svg",
  "author": "RedCarpG",
  "source": "https://github.com/RedCarpG/cirra-plugins",
  "official": true,
  "cirra": { "api": "{{api}}" },
  "contributes": {
    "windows": [{ "id": "main", "title": "{{name}}", "page": "web/index.html", "width": 480, "height": 640 }]
  },
  "permissions": {},
  "game": {
    "stage": "window",
    "window": "main",
    "minutes": "一局 3–5 分钟",
    "tags": ["{{name}}"],
    "cover": "web/cover.svg"
  }
}
