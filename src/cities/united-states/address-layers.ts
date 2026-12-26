import { lotIdOf } from "../washington/open-data";
import type { AddressLayer } from "./address-layer";

/** Where each of these cities has its addresses. States and counties cover more than one city. */

const online = (server: string, organization: string, service: string, layer = 0) =>
  `https://${server}.arcgis.com/${organization}/arcgis/rest/services/${service}/FeatureServer/${layer}`;

const TEXAS = {
  layer:
    "https://feature.geographic.texas.gov/arcgis/rest/services/Address_Points/stratmap_address_points_48_most_recent/MapServer/0",
  number: { column: "add_number", isText: true },
  name: "st_name",
  street: ["st_predir", "st_pretyp", "st_name", "st_postyp", "st_posdir"],
} as const;

const OHIO = {
  layer: online("services2", "MlJ0G8iWUyC7jAmu", "Statewide_LBRS_Address_Points"),
  number: { column: "HOUSENUM" },
  name: "ST_NAME",
  street: ["ST_PREFIX", "ST_NAME", "ST_TYPE", "ST_SUFFIX"],
} as const;

export const addressLayers = {
  austin: {
    city: "Austin",
    layer: online("services", "0L95CJ0VTaxqcmED", "LOCATION_address_points"),
    number: { column: "ADDRESS" },
    name: "STREET_NAME",
    street: ["PREFIX_DIRECTION", "STREET_NAME", "STREET_TYPE", "SUFFIX_DIRECTION"],
  },
  miami: {
    city: "Miami",
    layer: online("services", "8Pc9XBTAsYuxx9Ny", "GeoAddress_gdb"),
    number: { column: "HSE_NUM" },
    name: "ST_NAME",
    street: ["SNAME"],
    within: "MUNIC_NAME='MIAMI'",
    lotId: "FOLIO",
  },
  washington: {
    city: "Washington",
    layer: "https://maps2.dcgis.dc.gov/dcgis/rest/services/DCGIS_DATA/Location_WebMercator/MapServer/0",
    number: { column: "ADDRESS_NUMBER" },
    name: "STREET_NAME",
    street: ["STREET_NAME", "STREET_TYPE", "QUADRANT"],
    within: "STATUS='ACTIVE'",
    lotId: "SSL",
    readLotId: lotIdOf,
  },
  dallas: {
    city: "Dallas",
    layer: online("services2", "rwnOSbfKSwyTBcwN", "AddressPoints"),
    number: { column: "HOUSENUMBER" },
    name: "NAME",
    street: ["FULLSTREETNAME"],
  },
  "fort-worth": {
    city: "Fort Worth",
    ...TEXAS,
    within: "post_comm='FORT WORTH'",
    inside: { south: 32.55, west: -97.6, north: 33.05, east: -97.03 },
  },
  arlington: {
    city: "Arlington",
    ...TEXAS,
    within: "post_comm='ARLINGTON'",
    inside: { south: 32.58, west: -97.24, north: 32.82, east: -97.03 },
  },
  "san-antonio": {
    city: "San Antonio",
    layer: online("services", "g1fRTDLeMgspWrYp", "COSA_Address", 15),
    number: { column: "HouseNumber" },
    name: "Name",
    street: ["PreDirection", "Name", "AbbrevType", "PostDirection"],
  },
  denver: {
    city: "Denver",
    layer: online("services1", "zdB7qR0BtYrg0Xpl", "ODC_CITY_LOC_ADDRESSPUBLIC_P", 31),
    number: { column: "ADDRESS_NUMBER" },
    name: "STREET_NAME",
    street: ["PREDIRECTIONAL", "STREET_NAME", "POSTTYPE", "POSTDIRECTIONAL"],
    mixedCase: true,
  },
  nashville: {
    city: "Nashville",
    layer: online("services1", "YuVBSS7Y1of2Qud1", "Tennessee_NG911_Address_Points"),
    number: { column: "Add_Number" },
    name: "St_Name",
    street: ["StNam_Full"],
    within: "County='DAVIDSON'",
  },
  columbus: {
    city: "Columbus",
    layer: online("services1", "9yy6msODkIBzkUXU", "Address_Points"),
    number: { column: "ADDR_NUM", isText: true },
    name: "STR_NAME",
    street: ["PRE_DIR", "STR_NAME", "STR_TYPE", "SUF_DIR"],
    within: "CITY='COLUMBUS'",
  },
  cleveland: { city: "Cleveland", ...OHIO, within: "FIPSCODE='16000'" },
  cincinnati: { city: "Cincinnati", ...OHIO, within: "COUNTY='Hamilton' AND USPS_CITY='CINCINNATI'" },
  "las-vegas": {
    city: "Las Vegas",
    layer: online("services7", "L9YKUNJNbUSr033r", "Address_Points_SAMs_Lite_1030896"),
    number: { column: "NUMBER", isText: true },
    name: "STREET",
    street: ["STREET", "TAG"],
    startsWithDirection: true,
    // The post office also calls the suburbs around it Las Vegas. This is the city itself, and little more.
    within: "CITY='LAS VEGAS'",
    inside: { south: 36.12, west: -115.43, north: 36.39, east: -115.06 },
  },
  raleigh: {
    city: "Raleigh",
    layer: online("services1", "a7CWfuGP5ZnLYE7I", "Wake_County_MAR_Address_Data_Public"),
    number: { column: "ADDRNUM", isText: true },
    name: "STNAME",
    street: ["COMPLETE_STREET_NAME"],
    mixedCase: true,
    within: "PLAN_JURIS='Raleigh'",
  },
  minneapolis: {
    city: "Minneapolis",
    layer: "https://gis.hennepin.us/arcgis/rest/services/HennepinData/LAND_PROPERTY/MapServer/0",
    number: { column: "ANUMBER" },
    name: "ST_NAME",
    street: ["ST_PRE_DIR", "ST_NAME", "ST_POS_TYP", "ST_POS_DIR"],
    mixedCase: true,
    within: "MUNI_NAME='Minneapolis'",
  },
  mesa: {
    city: "Mesa",
    layer: online("services2", "1gVyYKfYgW5Nxb1V", "Address"),
    number: { column: "ADDRESSNUMBER" },
    name: "ADDRESSSTREETNAME",
    street: ["ADDRESSSTREETNAME"],
    startsWithDirection: true,
    within: "JURISDICTION='MESA'",
  },
  pittsburgh: {
    city: "Pittsburgh",
    layer: "https://gisdata.alleghenycounty.us/arcgis/rest/services/Addressing/Addressing_AddressPoints/MapServer/0",
    number: { column: "ADDR_NUM" },
    name: "ST_NAME",
    street: ["ST_PREFIX", "ST_NAME", "ST_TYPE", "ST_SUFFIX"],
    within: "MUNICIPALITY='CITY OF PITTSBURGH'",
  },
  milwaukee: {
    city: "Milwaukee",
    layer: online("services2", "s1wgJQKbKJihhhaT", "Milwaukee_County_Address_Points", 56),
    number: { column: "HouseNo" },
    name: "Street",
    street: ["Dir", "Street", "StType"],
    within: "Muni='Milwaukee'",
  },
  orlando: {
    city: "Orlando",
    layer: online("services5", "mMuoPCaIYD4wEgDl", "Address_Point", 22),
    number: { column: "StreetNumber" },
    name: "StreetName",
    street: ["FullStreetName"],
    within: "City='ORLANDO'",
  },
  norfolk: {
    city: "Norfolk",
    layer: "https://vginmaps.vdem.virginia.gov/arcgis/rest/services/VA_Base_Layers/VA_Address_Points/FeatureServer/0",
    number: { column: "ADDRNUM", isText: true },
    name: "STREET_NAME",
    street: ["FULLNAME"],
    within: "FIPS='51710'",
  },
  buffalo: {
    city: "Buffalo",
    layer: online("services6", "EbVsqZ18sv1kVJ3k", "NYS_Address_Points"),
    number: { column: "AddressNumber" },
    name: "StreetName",
    street: ["PreDirectional", "StreetName", "PostType", "PostDirectional"],
    mixedCase: true,
    within: "CityTownName='Buffalo'",
    inside: { south: 42.82, west: -78.92, north: 42.97, east: -78.79 },
  },
} satisfies Record<string, AddressLayer>;
