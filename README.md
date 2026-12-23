# Head Start Solutions website

Redesign of [headstartsolutions.llc](https://www.headstartsolutions.llc): a light, green, animated multi-page site that keeps the original logo and content.

## Pages

| File | Page |
| --- | --- |
| `index.html` | Home |
| `team.html` | Meet The Team |
| `expertise.html` | Expertise |
| `services.html` | Services (Project Management Redefined, Program Evaluation, Organizational & Process Improvement) |
| `tools.html` | Tools (Outcomes CRM, TRACE Framework, PM & Budget Manager, Evaluation Planner, Grant Pipeline & Award Tracker, Time & Effort Tracker) |
| `contact.html` | Contact (link to booking, plus a message form) |
| `book.html` | Book a Zoom call, under Contact and at `/book` (setup: [`booking/README.md`](booking/README.md)) |
| `matt.html`, `kassim.html`, `josh.html` | Full team bios |

Shared styles are in `style.css`, the animations are in `script.js`, and the logos are in `img/`.

## Run locally

It's plain HTML, CSS and JavaScript with no build step. Open `index.html` in a browser, or serve the folder:

```sh
python3 -m http.server 8000
```

## Still to add

