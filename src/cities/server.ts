import { arlingtonSource } from "./arlington/source";
import { austinSource } from "./austin/source";
import { bostonSource } from "./boston/source";
import { bristolSource } from "./bristol/source";
import { buffaloSource } from "./buffalo/source";
import { calgarySource } from "./calgary/source";
import { chicagoSource } from "./chicago/source";
import { cincinnatiSource } from "./cincinnati/source";
import { clevelandSource } from "./cleveland/source";
import { columbusSource } from "./columbus/source";
import { dallasSource } from "./dallas/source";
import { denverSource } from "./denver/source";
import { edmontonSource } from "./edmonton/source";
import { fortWorthSource } from "./fort-worth/source";
import { lasVegasSource } from "./las-vegas/source";
import { londonSource } from "./london/source";
import { losAngelesSource } from "./los-angeles/source";
import { lyonSource } from "./lyon/source";
import { marseilleSource } from "./marseille/source";
import { melbourneSource } from "./melbourne/source";
import { mesaSource } from "./mesa/source";
import { miamiSource } from "./miami/source";
import { milwaukeeSource } from "./milwaukee/source";
import { minneapolisSource } from "./minneapolis/source";
import { montrealSource } from "./montreal/source";
import { nashvilleSource } from "./nashville/source";
import { newOrleansSource } from "./new-orleans/source";
import { newYorkSource } from "./new-york/source";
import { norfolkSource } from "./norfolk/source";
import { nottinghamSource } from "./nottingham/source";
import { orlandoSource } from "./orlando/source";
import { parisSource } from "./paris/source";
import { philadelphiaSource } from "./philadelphia/source";
import { pittsburghSource } from "./pittsburgh/source";
import { raleighSource } from "./raleigh/source";
import { sanAntonioSource } from "./san-antonio/source";
import { sanDiegoSource } from "./san-diego/source";
import { sanFranciscoSource } from "./san-francisco/source";
import { sanJoseSource } from "./san-jose/source";
import { seattleSource } from "./seattle/source";
import { sydneySource } from "./sydney/source";
import { torontoSource } from "./toronto/source";
import type { CitySource } from "./types";
import { vancouverSource } from "./vancouver/source";
import { washingtonSource } from "./washington/source";

/** Live lookups per city. These run on the server only. */
const sources = new Map<string, CitySource>([
  ["new-york", newYorkSource],
  ["los-angeles", losAngelesSource],
  ["san-francisco", sanFranciscoSource],
  ["san-diego", sanDiegoSource],
  ["chicago", chicagoSource],
  ["boston", bostonSource],
  ["miami", miamiSource],
  ["seattle", seattleSource],
  ["philadelphia", philadelphiaSource],
  ["washington", washingtonSource],
  ["austin", austinSource],
  ["dallas", dallasSource],
  ["fort-worth", fortWorthSource],
  ["san-antonio", sanAntonioSource],
  ["arlington", arlingtonSource],
  ["denver", denverSource],
  ["nashville", nashvilleSource],
  ["columbus", columbusSource],
  ["cleveland", clevelandSource],
  ["cincinnati", cincinnatiSource],
  ["las-vegas", lasVegasSource],
  ["raleigh", raleighSource],
  ["minneapolis", minneapolisSource],
  ["mesa", mesaSource],
  ["new-orleans", newOrleansSource],
  ["pittsburgh", pittsburghSource],
  ["milwaukee", milwaukeeSource],
  ["san-jose", sanJoseSource],
  ["orlando", orlandoSource],
  ["norfolk", norfolkSource],
  ["buffalo", buffaloSource],
  ["toronto", torontoSource],
  ["montreal", montrealSource],
  ["vancouver", vancouverSource],
  ["calgary", calgarySource],
  ["edmonton", edmontonSource],
  ["london", londonSource],
  ["bristol", bristolSource],
  ["nottingham", nottinghamSource],
  ["paris", parisSource],
  ["lyon", lyonSource],
  ["marseille", marseilleSource],
  ["sydney", sydneySource],
  ["melbourne", melbourneSource],
]);

export const getCitySource = (cityId: string) => sources.get(cityId);
