/* Los nombres que comparte con Nexo. Si cambian: UPDATE_GOLDEN=1 y copiar
 * tests/golden/catalogo.json a tests/fixtures/quinteto-catalogo.json de Nexo. */
import { GOAL_PHASES, GK_ACTION_LABEL, ZONED_LABEL } from "../../src/domain/catalog.js";
import { POSITIONS } from "../../src/domain/match.js";
import { ZONE_KEYS, ZONE_KEYS_FINE, toCoarseKey } from "../../src/zonas.js";

export const catalogo = {
  fases: GOAL_PHASES.map((p) => p.key), posiciones: POSITIONS, zonas: ZONE_KEYS,
  zonasFinas: Object.fromEntries(ZONE_KEYS_FINE.map((k) => [k, toCoarseKey(k)])),
  acciones: Object.keys(ZONED_LABEL), portero: Object.keys(GK_ACTION_LABEL),
};
