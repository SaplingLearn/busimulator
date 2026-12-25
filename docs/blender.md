# The campus in Blender

Blender is a free 3D program. Blosm is a free add-on for it that builds a city out of OpenStreetMap. With both
you can open the campus on your own computer, turn it round, take pictures of it, and lay two versions of it on top
of each other:

- the **game's own campus**, the same buildings you walk past in the simulator;
- the **map's campus**, what Blosm builds out of the OpenStreetMap data the game started from.

Nothing you do in Blender changes the game.

You need about 2 GB of free space and half an hour the first time. Blender 5.3.1 runs on Windows and on Macs
with an Apple chip (M1 or newer). For an older Mac with an Intel chip there is only Blender 4.5; Blosm
takes 4.5 or newer, but this guide has not been tried with it.

## 1. Install Blender

1. Go to <https://www.blender.org/download/> and download Blender 5.3.1.
   If the page offers a newer one by now, 5.3.1 is still at <https://download.blender.org/release/Blender5.3/>:
   `blender-5.3.1-macos-arm64.dmg` for a Mac, `blender-5.3.1-windows-x64.msi` for Windows.
2. Mac: open the downloaded file and drag Blender into Applications. Windows: open it and click through the installer.
3. Start Blender once, so that the computer asks its questions now. Close the picture in the middle by clicking beside it.

## 2. Install Blosm, the free version

1. Go to <https://prochitecture.gumroad.com/l/blender-osm>. Type `0` as the price and get it. (There is also a paid
   "Pro" version on another page. You do not need it. Do not take the zip from the add-on's GitHub page either: that is the
   raw source of both versions.)
2. You get a file named like `blosm_2.9.0.zip`. **Do not unpack it.** Safari on a Mac unpacks it by itself: switch that off
   first in Safari, Settings, General, "Open safe files after downloading".
3. In Blender: **Edit**, **Preferences**, **Add-ons**. The small arrow at the top right opens a menu: **Install from Disk...**
   Choose the zip file.
4. Type `blosm` in the search field of the same window. The box beside **Blosm** must be ticked. Open the entry with
   the little arrow beside it.
5. **Data directory for downloaded files**: click the folder symbol and choose any folder, for example a new one named
   `blosm` in your documents. Blosm refuses to work without it, even for files you already have.
6. Leave every field for keys and tokens empty.

## 3. Build the campus file

This makes one file with both campuses in it. It needs no internet: the map data is part of this project.

Open a terminal (Mac: the program **Terminal**; Windows: **PowerShell**) and go to the project's folder: type `cd` and a
space, drag the folder into the window, press Enter. Then paste this line and press Enter.

On a Mac:

```bash
/Applications/Blender.app/Contents/MacOS/Blender --background --python-exit-code 1 --python tools/blender/import_osm.py --python tools/blender/add_game.py
```

On Windows:

```bash
& "C:\Program Files\Blender Foundation\Blender 5.3\blender.exe" --background --python-exit-code 1 --python tools/blender/import_osm.py --python tools/blender/add_game.py
```

It takes about half a minute. Near the end it says where the file is: `tools/blender/out/campus.blend`, 14 MB.
If it says that Blosm is not installed, go back to step 2.

## 4. Look at it

Double-click `tools/blender/out/campus.blend`.

| To do this | |
|---|---|
| turn the view | hold the middle mouse button and move; on a trackpad, two fingers |
| move along | the same with Shift held |
| come closer | the mouse wheel; on a trackpad, two fingers with Ctrl held |
| jump to one thing | click it, then the `.` key of the number pad (or the menu View, Frame Selected) |
| see it in its colours | the small round buttons at the top right of the view: the third one |

The list at the top right holds the parts. The **eye** behind each name shows and hides it:

| In the list | |
|---|---|
| Game campus | the game's buildings, one single object |
| Game ground | the game's river, lawns, streets; simple balls stand for the trees |
| OpenStreetMap (blosm) | the map's buildings, hidden at first. One object for each, named after its place in the map |
| OpenStreetMap streets (blosm) | the map's streets, hidden at first |

Show the first and the third together and each building stands inside its twin. Where the two differ in height or roof, one
sticks out of the other.

Click a building of the map's campus, then the small orange square in the column at the right (Object Properties)
and open **Custom Properties** at the bottom: there is everything the map knows about it, such as `height`,
`building:levels` or `roof:shape`. `sim:ref` is its number: `way/29927783` is at
`https://www.openstreetmap.org/way/29927783`.

## 5. Import the campus yourself

Step 3 did this for you. By hand it goes like this, and it is how you would import any other place too.

1. **File**, **New**, **General**. Click the grey cube and press Delete.
2. Press `N`. A column opens at the right of the view; click its tab **Blosm**.
3. In the box at the top choose **OpenStreetMap**.
4. Under **Import from** choose **Local file**. In the field **File** choose `tools/blender/out/campus.osm` of this project
   (step 3 made it).
5. Leave **3D** chosen (if there is a choice between "3D realistic" and "3D simple", take **3D simple**: the other one needs
   files that come with the paid version). Leave everything else as it is.
6. Click **import**. The buildings appear one after the other.
7. If the far end is cut off: the tab **View** in the same column, **Clip End**, `10000 m`.

To import another place from the internet, choose **Database server** instead of Local file, click **select** (your browser opens
a map: mark a small area and copy what it says), then **paste**, then **import**.

**Do not use** Blosm's "3D Tiles" (Google's photographed cities), its satellite pictures or its terrain for this project. The
rules in `CLAUDE.md` forbid taking shapes or textures from Google's 3D view, and those sources ask for keys and money.

### What the free version can do

| Free version | Only in the paid version |
|---|---|
| buildings with height, storeys, parts and roof shapes, in plain colours | walls with window textures, lit windows |
| streets, paths, railways, river, woods, lawns | trees as 3D objects |
| files from your disk or areas from the internet | satellite pictures laid over a terrain (not for this project anyway) |

A building the map gives no height gets one from Blosm **by chance**, four to six storeys. So a building that is
taller in the map's campus is not proof of anything: look at its Custom Properties for a `height` first.

## 6. Take a picture

This makes a picture of the game's campus from above the river, on the processor. It takes about two minutes.

On a Mac:

```bash
/Applications/Blender.app/Contents/MacOS/Blender --background --python-exit-code 1 --python tools/blender/render.py
```

On Windows:

```bash
& "C:\Program Files\Blender Foundation\Blender 5.3\blender.exe" --background --python-exit-code 1 --python tools/blender/render.py
```

The picture is `tools/blender/out/campus.png`. Behind ` -- ` at the end of the line you can say more:

| Add | |
|---|---|
| `-- --what blosm` | the map's campus instead of the game's |
| `-- --samples 200` | finer and slower |
| `-- --size 3840x2160` | larger and slower |
| `-- "--sun=250,12"` | the sun in the south-west (250 degrees on a compass), low (12 degrees) |
| `-- "--from=-250,430,190" "--to=330,-60,0"` | where the camera is and what it looks at: metres east, metres north, metres up |

Several go behind one single ` -- `. Keep the quotation marks where they are: Windows tears the numbers apart without them.

## 7. Compare the two, building by building

On a Mac:

```bash
/Applications/Blender.app/Contents/MacOS/Blender --background --python-exit-code 1 --python tools/blender/compare.py
```

On Windows:

```bash
& "C:\Program Files\Blender Foundation\Blender 5.3\blender.exe" --background --python-exit-code 1 --python tools/blender/compare.py
```

It takes about 20 seconds and writes three tables into
`tools/blender/out/`: `differences.md` and `differences.csv`, where the map's tags say something the game does not show,
most visible from Commonwealth Avenue first, and `buildings.csv` with the measurements of every building.
A row is a question, not a mistake: the column `source` says where the game's building was made by hand or
its height taken from a filing, and there the game is usually right.

## When something changes

| Changed | Do |
|---|---|
| the game's buildings (`npm run buildings`) | step 3 again |
| the map data (`tools/osm-snapshot/`) | step 3 again |

Step 3 writes `campus.blend` anew. Save your own work under another name.

## Credit

The map data is **© OpenStreetMap contributors**, under the Open Database Licence
(<https://www.openstreetmap.org/copyright>). Write that beside every picture you show. The .blend carries it as a text
named `CREDITS`. `campus.osm` has its points moved by up to 2 m to fit the game: never upload it to OpenStreetMap.

Blosm is by Prochitecture, under the GPL-3. Nothing of it is copied into this project; the scripts only
press its import button.

## For developers

| File in `tools/blender/` | |
|---|---|
| `campus.py` | the frame (numbers read from `src/frame.js`), paths, credit |
| `snapshot_to_osm.py` | `tools/osm-snapshot/*.json.gz` to an .osm file; also runs without Blender |
| `import_osm.py` | step 1: an empty scene, Blosm's import, saves the .blend |
| `add_game.py` | step 2: the game's glb and `ground.json` into the same file |
| `compare.py` | step 3: measures both from above, reads the tags, writes the tables |
| `render.py` | one picture with Cycles |

All take `-- --blend FILE`. Blosm measures on another map projection than `src/frame.js`; the converter puts every
point where Blosm's projection returns the game's metres, so the outlines of the two models agree to less than a millimetre
(`to_blosm` in `campus.py`). Tried with Blender 5.3.1 on Linux, without a window, and with
Blosm 2.9.0 from its public source with the paid part taken out, not with the free zip itself;
the clicks in steps 1, 2, 4 and 5 and the Mac and Windows lines have not been tried on such a computer.
