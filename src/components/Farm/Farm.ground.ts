import { drawBuildingBackgrounds } from "../../helpers/buildingBackgrounds";
import {
  drawBuildingShadows,
  drawDefaultBuildingShadows,
} from "../../helpers/buildingShadows";
import { getSeasonName } from "../../helpers/date";
import {
  getDefaultBuildings,
  type IPlacedBuilding,
} from "../../helpers/defaultBuildings";
import { getJunimoAreaMap } from "../../helpers/junimoArea";
import {
  drawBuildingSiteFloors,
  type IBuildSite,
} from "../../helpers/renderBuildingSites";
import { drawBushShadows } from "../../helpers/renderBushes";
import { renderFloorsToContext } from "../../helpers/renderFloors";
import { renderRugsToContext } from "../../helpers/renderItems";
import {
  type ICropAreaImages,
  renderCropAreasToContext,
  renderSoilToContext,
  renderWateredSoilToContext,
} from "../../helpers/renderTileMaps";
import { getScarecrowMap } from "../../helpers/soilMaps";
import type { IMarkDraws } from "../../helpers/tileMarks";
import type { IHand } from "./Farm.hand";

interface IGroundImages {
  buildings: HTMLImageElement;
  bushes: HTMLImageElement;
  flooring: HTMLImageElement;
  flooringWinter: HTMLImageElement;
  highlight: ICropAreaImages;
  hoeDirt: HTMLImageElement;
  hoeDirtSnow: HTMLImageElement;
  items: HTMLImageElement;
}

// equipment and plannedItems have the things in hand in them, as they are
// when placed, and shownBuildings have the stage of each build animation in
// the place of its building. tiles draws the tiles of the floors and the rugs
// in hand.
export interface IGround {
  buildings: readonly IPlannedBuilding[];
  cutBushes?: readonly ICutBush[];
  date: number;
  equipment: IFarmEquipment;
  hand: IHand;
  looks: IFarmLooks;
  map: IFarmMap;
  plannedItems: IFarmItems<TFarmItem[]>;
  shownBuildings: readonly IPlacedBuilding[];
  sites: readonly IBuildSite[];
  tiles: Pick<
    IMarkDraws,
    "drawOverGround" | "drawUnderFloors" | "drawUnderRugs"
  >;
}

export function drawGround(
  context: CanvasRenderingContext2D,
  images: IGroundImages,
  ground: IGround,
) {
  const { buildings, cutBushes, date, equipment, hand, map } = ground;
  const { plannedItems, shownBuildings, tiles } = ground;
  const season = getSeasonName(date);
  const soilImage = season === "winter" ? images.hoeDirtSnow : images.hoeDirt;
  const withHand = [...shownBuildings, ...hand.buildings];

  // The plan canvas is over the map canvas, so these shadows are under the
  // floors as long as they come first.
  drawBuildingShadows(context, images.buildings, withHand, "underFloors");
  drawBuildingBackgrounds(
    context,
    images.buildings,
    [...getDefaultBuildings(map, ground.looks), ...withHand],
    season,
  );

  tiles.drawUnderFloors();
  renderFloorsToContext(context, images, equipment, date, map);
  tiles.drawUnderRugs();
  renderRugsToContext(context, images.items, equipment, date);
  renderSoilToContext(
    context,
    soilImage,
    plannedItems,
    map,
    date,
    buildings,
    cutBushes,
  );
  renderWateredSoilToContext(
    context,
    soilImage,
    plannedItems,
    map,
    date,
    buildings,
    cutBushes,
  );

  drawDefaultBuildingShadows(context, images.buildings, map, "overFloors");
  drawBuildingShadows(context, images.buildings, withHand, "overFloors");
  drawBushShadows(context, images.bushes, { cutBushes, date, map });
  drawBuildingSiteFloors(context, images.buildings, ground.sites);

  renderCropAreasToContext(context, images.highlight, {
    junimo: getJunimoAreaMap(withHand, map, date, buildings, cutBushes),
    scarecrow: getScarecrowMap(equipment, date, map, buildings, cutBushes),
  });
  tiles.drawOverGround();
}
