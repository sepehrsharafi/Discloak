import { arlington } from "./arlington";
import { austin } from "./austin";
import { boston } from "./boston";
import { bristol } from "./bristol";
import { buffalo } from "./buffalo";
import { calgary } from "./calgary";
import { chicago } from "./chicago";
import { cincinnati } from "./cincinnati";
import { cleveland } from "./cleveland";
import { columbus } from "./columbus";
import { dallas } from "./dallas";
import { denver } from "./denver";
import { edmonton } from "./edmonton";
import { fortWorth } from "./fort-worth";
import { lasVegas } from "./las-vegas";
import { london } from "./london";
import { losAngeles } from "./los-angeles";
import { lyon } from "./lyon";
import { marseille } from "./marseille";
import { melbourne } from "./melbourne";
import { mesa } from "./mesa";
import { miami } from "./miami";
import { milwaukee } from "./milwaukee";
import { minneapolis } from "./minneapolis";
import { montreal } from "./montreal";
import { nashville } from "./nashville";
import { newOrleans } from "./new-orleans";
import { newYork } from "./new-york";
import { norfolk } from "./norfolk";
import { nottingham } from "./nottingham";
import { orlando } from "./orlando";
import { paris } from "./paris";
import { philadelphia } from "./philadelphia";
import { pittsburgh } from "./pittsburgh";
import { raleigh } from "./raleigh";
import { sanAntonio } from "./san-antonio";
import { sanDiego } from "./san-diego";
import { sanFrancisco } from "./san-francisco";
import { sanJose } from "./san-jose";
import { seattle } from "./seattle";
import { sydney } from "./sydney";
import { toronto } from "./toronto";
import type { City } from "./types";
import { vancouver } from "./vancouver";
import { washington } from "./washington";

/** Every city the site covers. Adding one means adding it here and in `server.ts`. */
export const cities: City[] = [
  newYork,
  losAngeles,
  sanFrancisco,
  sanDiego,
  chicago,
  boston,
  miami,
  seattle,
  philadelphia,
  washington,
  austin,
  dallas,
  fortWorth,
  sanAntonio,
  arlington,
  denver,
  nashville,
  columbus,
  cleveland,
  cincinnati,
  lasVegas,
  raleigh,
  minneapolis,
  mesa,
  newOrleans,
  pittsburgh,
  milwaukee,
  sanJose,
  orlando,
  norfolk,
  buffalo,
  toronto,
  montreal,
  vancouver,
  calgary,
  edmonton,
  london,
  bristol,
  nottingham,
  paris,
  lyon,
  marseille,
  sydney,
  melbourne,
];

export const defaultCity = newYork;

export const findCity = (id: string) => cities.find((city) => city.id === id);
