# VEX IQ Level Up 2026-2027: Robot Lab and robot code

- **Robot Lab** (web simulator): <https://junenguyen2108.github.io/Vexeds/>, or open `index.html` in a browser.
- **Robot code** for three robots: Zenith, Skyward and Robot4.

## Folders

| Folder | What is inside |
|---|---|
| `index.html` | The Robot Lab page. It stays in the root because GitHub Pages opens it from here. |
| `web/js/` | Simulator, Code Lab, controller and the robot programs shown in Code Lab |
| `web/data/` | Robot model and wiring data |
| `web/lib/` | three.js |
| `web/css/` | Page styles |
| `web/drawings/` | Build drawing pages (not loaded by the page) |
| `Zenith/`, `Skyward/`, `Robot4/` | Code for each robot, kept apart because each one is tuned differently |
| `Shared/` | Files used by all teams |

Inside each robot folder:

- the main folder holds the code that runs on the robot (`.iqcpp` opens in VEXcode IQ, `.cpp` is the same kind of program as plain text);
- `Explain/` holds commented versions for learning;
- `backup/` holds older versions that worked.

## Main programs

| Robot | Program | Use |
|---|---|---|
| Zenith | `Zenith/Auto_Zenith_R4.cpp` | Autonomous Route 4, frozen copy |
| Zenith | `Zenith/Zenith_3xL4_FirstBag_Loop.iqcpp` | Autonomous Route 4, working copy |
| Zenith | `Zenith/Explain/Driver_Zenith_explained.cpp` | Driver control, with comments |
| Skyward | `Skyward/Skyward_FirstBag_Loop.iqcpp` | Autonomous, confirmed on the robot |
| Skyward | `Skyward/Skyward_Route5.iqcpp` | Autonomous Route 5 |
| Skyward | `Skyward/DK_Skyward.iqcpp` | Driver control |
| Robot4 | `Robot4/Robot4_FirstBag_Loop.iqcpp` | Autonomous |

`web/js/program-sources.js` holds a copy of the programs shown in Code Lab. After changing a program, update that file too.
