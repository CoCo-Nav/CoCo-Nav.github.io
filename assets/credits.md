# CoCo waterfront scene

We built and lit this street in Blender for Figures 1 to 3. The two layouts of Figure 1 share a Cycles render. Figure 2a uses six independent Cycles renders of the same street with new cameras, actor placements, parcels, a pedestrian signal and route markings. Vehicles and roadworks are omitted from these six views. Figure 3 uses ten new perspectives under the skies assigned by the CityNav RTX catalog. Scene lighting, exposure, volume scattering, precipitation and wet pavement were staged to distinguish the ten styles at print size. All source assets were available in the project repository under `assets/visual`. The model uses the following resources.

* The gold sedan adapts [FREE BMW M3 E30](https://sketchfab.com/3d-models/free-bmw-m3-e30-ac3c7013434e403e8faff87948caf422) by Martin Trafas, [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/), via the [Auto Atlas conversion](https://github.com/ahnuchen/auto-atlas/blob/master/public/models/free_bmw_m3_e30.glb). The project unpacked the mesh. Figures 1 and 3 use the rescaled, recolored model on the road.
* The [High-Roof Delivery Van](https://tevy.dev/models/delivery-van) by tevy uses the project's LOD1 conversion under [CC0](https://creativecommons.org/publicdomain/zero/1.0/).
* The walking and standing pedestrians come from [Microsoft Rocketbox](https://github.com/microsoft/Microsoft-Rocketbox/tree/0943055db6ec570bcef9f2c8b41c9e5467c808f9), using the eight CityNav USD conversions in `people/manifest.json`. The scene selects individual poses, adjusts scale, adds a pack, poses the conversational gestures and packs reduced-resolution copies of the avatar textures.
* [Poly Haven](https://polyhaven.com/license) assets in the local street and urban kits are CC0. The models include Island Tree 01 and 02, Modular Urban Apartments Facade, Modular Street Seating, Metal Trash Can, Potted Plant 02, Fern 02, Exterior Aircon Unit and Fire Hydrant. The physical materials use Concrete Pavement 02, Brick Pavement 04, Worn Asphalt, Brick Wall 10, Painted Plaster Wall, Concrete Wall 008 and Leafy Grass. The light rig combines Kloofendal Misty Morning Pure Sky, Kloofendal 48d Partly Cloudy Pure Sky and a directional sun. The other eight CC0 sky maps in Figure 3 are Qwantani Noon, Overcast Soil, Kloofendal Overcast, Belfast Sunset, Qwantani Dusk 2, Qwantani Night, Qwantani Moonrise and Snow Field. See the project rendering script `citynav_styles.py` for the exact Pure Sky filenames and camera settings.
* CityNav provides the streetlamp, produce stall and bicycle rack meshes. The render script builds the shops, balconies, palms, pier, boats, cyclist, crossing, roadworks, robots, route and revision objects from geometry. The five poses in Figure 1 refer to separate staged inputs. The render uses no generated image layers.

## Microsoft Rocketbox

MIT License

Copyright (c) 2020 Microsoft

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.

## Project website

The four opening scenes illustrate skills in the CoCo library. We animated the quadruped with a procedural gait and joint constraints, staged the encounters and rendered them with Blender Cycles. These scenes use the street materials and Microsoft Rocketbox pedestrians credited above. The interactive mesh in Resources uses the same quadruped design. Its sensor annotations follow the paper.

The one-minute CityNav FPV tour uses a choreographed free camera. CityNav controls the traffic and pedestrians. The first three chapters show Town10HD_Opt, Town_C and Town15 from [CARLA 1.0](https://github.com/carla-simulator/carla/releases/tag/1.0), Computer Vision Center (CVC), Universitat Autònoma de Barcelona (UAB). We rendered the original maps in Unreal Engine with custom camera paths and lighting, then edited and color graded the footage. See the [CARLA asset terms](https://github.com/carla-simulator/carla/blob/ue58-dev/README.md#licenses) and [map and asset credits](https://github.com/CoCo-Nav/CoCo/blob/main/THIRD_PARTY.md). The remaining six chapters use the procedural CityNav streets. The map cards and documentation previews are excerpts from the same film.

The test replays use the CoCo controller logs for `plaza-08-s08`, `clinic-08-s19` and `boulevard-08-s09`. We replayed the actions in CityNav-Streets and rendered the front camera in cinematic mode at every decision and at arrival. Detections, active skills and telemetry come from the logged decisions.

The ABotN clips use the [ABotN-Bench](https://github.com/amap-cvlab/ABot-Navigation/tree/ABotN-Bench) evaluator, render service and PointBench and POIBench 3D Gaussian reconstructions from the local dataset. We reran CoCo and rendered the camera along the recorded poses, interpolating between decisions for playback. The charts use the original full evaluation for CoCo and the [ABot-N1 report](https://arxiv.org/abs/2607.10383) for published baselines. Table 5 includes the single-task ABot-N1 variant. CoCo receives the entrance point on POIBench.

The decision viewer pairs the staged renders in Figure 2 with the corresponding policy probes. The ten style studies come from Figure 3. The two games use original canvas graphics and independent scoring rules. Scores stay in the browser.

Manrope, Space Grotesk and IBM Plex Mono are packaged under their respective SIL Open Font Licenses in the fonts directory.
