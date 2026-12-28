import type { Photo } from "../types.js";

// Stock photos from Unsplash and Pexels. The homes themselves are invented, so
// outdoor photos show the area around a stay and are captioned that way.
// `alt` says what is actually in the picture.
const unsplash = (id: string, alt: string, caption: string): Photo => ({
  src: `https://images.unsplash.com/photo-${id}?auto=format&fit=crop&w=1600&q=80`,
  alt,
  caption,
});
const pexels = (id: number, alt: string, caption: string): Photo => ({
  src: `https://images.pexels.com/photos/${id}/pexels-photo-${id}.jpeg?auto=compress&cs=tinysrgb&w=1600`,
  alt,
  caption,
});

const rooms = {
  living: unsplash("1600210492486-724fe5c67fb0", "A bright living room with a sofa and plants", "The living room"),
  bedroom: unsplash("1616594039964-ae9021a400a0", "A made-up bed with white linen", "Where you'll sleep"),
  kitchen: unsplash("1556912173-46c336c7fd55", "A kitchen with wooden cabinets and a stove", "The kitchen"),
  loft: unsplash("1502672260266-1c1ef2d93688", "An open loft apartment with large windows", "The main room"),
  suite: unsplash("1611892440504-42a792e24d32", "A hotel-style bedroom with bedside lamps", "The bedroom"),
  studio: unsplash("1522708323590-d24dbb6b0267", "A compact studio with a bed and seating", "The studio"),
};

export const photosBySlug: Record<string, Photo[]> = {
  // Coast
  "saltline-house": [
    pexels(34636887, "A Goan villa among palms beside still water", "The house from the grove"),
    unsplash("1685271555713-f9bf8d6c3721", "A sandy beach seen between coconut palms", "The beach, four minutes away"),
    rooms.living, rooms.bedroom, rooms.kitchen,
  ],
  "the-net-loft": [
    unsplash("1593359652766-b77c5795bd65", "A sandy beach backed by a hillside of palms", "The beach below the loft"),
    unsplash("1641192936002-80e89555786f", "Dark rocks running into a calm blue sea", "The rocks at the end of the beach"),
    rooms.studio, rooms.bedroom,
    unsplash("1642516864588-aa717e16d1bb", "Small fishing boats on a flat blue sea", "Boats in the morning"),
  ],
  "cliff-lamp-house": [
    unsplash("1688867115849-f1d6d4fa04ac", "A long curve of beach under a green cliff", "The beach from the clifftop"),
    unsplash("1697216654723-96c045d36ae0", "Surf on a beach below a wooded headland", "The path down"),
    rooms.living, rooms.bedroom,
    unsplash("1672060519409-8b4f23f52297", "The sun low over the sea", "Sunset, straight ahead"),
  ],
  "sandbar-hut": [
    unsplash("1794247072169-df438c3acae9", "A wide beach with tall trees behind it", "The beach by the hut"),
    unsplash("1794247072160-14514d74b751", "Wet sand at low tide with trees in the distance", "Low tide"),
    rooms.studio, rooms.bedroom,
    unsplash("1794247073199-d98d3a7339ed", "Waves along a beach with a low hill beyond", "The long walk north"),
  ],
  "yellow-shutter-villa": [
    unsplash("1569157087866-f4a8e9250605", "A yellow colonial house with white trim and wooden doors", "The street front"),
    unsplash("1772633634752-7b7611e839fc", "Bougainvillea over a yellow wall", "Bougainvillea at the gate"),
    rooms.living, rooms.bedroom,
    unsplash("1598677833732-7857ae95afce", "An auto-rickshaw parked by palms near the sea", "The seafront nearby"),
  ],
  "driftwood-rooms": [
    unsplash("1638441173566-fc4ca312d0f8", "People beside a painted wooden fishing boat on a beach", "Boats on the sand"),
    unsplash("1706800978912-4364b8a8f1d5", "A small boat beyond the surf", "Coming in with the catch"),
    rooms.suite, rooms.bedroom,
    unsplash("1725946060989-05318ef5add4", "A straw parasol and chairs on an empty beach", "A quiet stretch of beach"),
  ],

  // Hills
  "deodar-cottage": [
    unsplash("1624304549170-587094a07a1e", "Wooden houses stacked on a mountain slope", "The village above the river"),
    unsplash("1642323806011-1f932bbcdac0", "Terraced fields and scattered houses on a hillside", "The terraces across the valley"),
    rooms.living, rooms.bedroom,
    unsplash("1672844804274-a3871f6e75b2", "Cloud drifting over a deep wooded valley", "Cloud in the valley"),
  ],
  "five-peaks-homestay": [
    unsplash("1683700914015-92be0e442390", "A line of snow peaks above blue ridges", "The peaks in the morning"),
    unsplash("1619796696638-f64ed3dac3d5", "A mountain range lit orange by low sun", "First light"),
    rooms.bedroom, rooms.kitchen,
    unsplash("1669362590089-b715e797c293", "Snow mountains behind dark forested hills", "The snowline from the road"),
  ],
  "tea-row-bungalow": [
    unsplash("1711192702535-eac61a78ecb0", "Tea slopes and trees below rocky hills", "The estate in the morning"),
    unsplash("1730351111586-1c98c8049f6f", "People picking tea among the bushes", "Picking day"),
    rooms.living, rooms.bedroom,
    unsplash("1673118857603-6ded0315bc4f", "Rows of tea bushes with tall trees and hills behind", "The walk through the rows"),
  ],
  "orchid-ledge": [
    unsplash("1656231737857-6f314080bbac", "Conifers and layered green hills in haze", "The ridges from the garden"),
    unsplash("1706444275489-1e0d525e6944", "Cloud lifting off a forested hill", "After rain"),
    rooms.bedroom, rooms.living,
    unsplash("1706444275487-37dc679313e2", "Mist over a dark green hillside", "A cloudy morning"),
  ],
  "pine-and-paddy": [
    unsplash("1759738102595-f01aa8b4b53e", "Rice fields under low cloud with hills behind", "The paddy after rain"),
    unsplash("1645252652092-6b535a6daea1", "A broad tree standing over rice fields", "The tree on the field path"),
    rooms.bedroom, rooms.kitchen,
    unsplash("1606029312045-47e04a6650d8", "Sunrise over a field of ripening rice", "Early, before the mist goes"),
  ],
  "bell-ridge-flat": [
    unsplash("1547106365-bb4b17f50a15", "A hill town at dusk under a pink sky", "The town at dusk"),
    unsplash("1675254608938-075f85df8592", "A railed walking path under autumn trees", "The ridge walk"),
    rooms.loft, rooms.bedroom,
    unsplash("1668808366597-fe785dc0d2cc", "Blue ridges falling away below a hillside town", "The view down the valley"),
  ],

  // Desert
  "khejri-courtyard": [
    unsplash("1697464026024-046547ebd141", "Low dunes dotted with trees and scrub", "The dunes past the back wall"),
    unsplash("1697464025977-cde058cfce42", "Two camels resting on sand", "The neighbours' camels"),
    rooms.bedroom, rooms.living,
    unsplash("1700756102943-fa388b2ed119", "The sun setting over dunes with a camel in the distance", "Sunset from the dunes"),
  ],
  "red-gate-haveli": [
    unsplash("1622225641765-8c8ef0dcb678", "Carved red sandstone havelis on a narrow street", "Havelis in the old city"),
    unsplash("1582998451055-5ce52763e246", "Carved balconies facing each other across a lane", "Looking up from the lane"),
    rooms.living, rooms.bedroom,
    unsplash("1682414181308-400ec8176833", "A green wooden door in a pale wall", "A door on the way in"),
  ],
  "well-keepers-house": [
    unsplash("1516522184673-de15e930962f", "Criss-crossing stone steps of a stepwell", "A stepwell"),
    unsplash("1605944087400-8a5992d7b066", "A person leading a camel across orange sand", "Out on the dunes"),
    rooms.bedroom, rooms.kitchen,
    unsplash("1743389384749-3af712ff81b7", "Sunlit steps zigzagging down a stone wall", "The steps in late sun"),
  ],
  "white-salt-bhunga": [
    unsplash("1670406312373-6d4d1776e4aa", "Camels crossing a white salt flat", "The salt flats"),
    unsplash("1669015881702-951de590db31", "A camel pulling a covered cart over white salt", "The ride out"),
    rooms.bedroom, rooms.living,
    unsplash("1670688599212-737088d7bbd5", "An orange sun setting over a flat horizon", "Sunset on the salt"),
  ],
  "crane-watch-house": [
    unsplash("1767810836123-610a2b954270", "A demoiselle crane standing by blue water", "A demoiselle crane"),
    unsplash("1740918140648-bd1c22e60fd8", "A lone tree on flat sand under a blue sky", "The land around the house"),
    rooms.living, rooms.bedroom,
    unsplash("1786904310620-030acc3d1810", "A demoiselle crane's head in close-up", "Seen up close"),
  ],
  "apricot-yard": [
    unsplash("1593118960299-4818285df788", "A camel on a sandy plain below bare mountains", "The cold desert at Hunder"),
    unsplash("1774798367352-dd73c74db5cf", "An animal grazing beside a stream under brown mountains", "The stream through the valley"),
    rooms.bedroom, rooms.kitchen,
    unsplash("1720593446768-45372cd424df", "A white monastery on a steep hillside", "A monastery up the valley"),
  ],

  // Backwater
  "slow-water-boat": [
    pexels(4056105, "Wooden houseboats on Kerala backwaters among palms", "Boats on the canal"),
    pexels(28890056, "Houseboats moored along a palm-lined channel", "Tying up before dark"),
    rooms.suite, rooms.bedroom,
    unsplash("1583768522824-792bf08ef0bc", "A thatched houseboat in low sun", "Late afternoon"),
  ],
  "canal-end-cabin": [
    unsplash("1700360898675-d87fdc8a71aa", "Dense coconut palms along a canal bank", "Where the path meets the water"),
    pexels(31460972, "A houseboat among palm trees on Kerala backwaters", "A boat going by"),
    rooms.studio, rooms.bedroom,
    pexels(28700142, "A houseboat behind a sheet of pink water lilies", "Lilies in season"),
  ],
  "lantern-boat": [
    pexels(34022242, "A Kerala houseboat under a blue sky", "Out on the lake"),
    unsplash("1593693397690-362cb9666fc2", "A white-roofed houseboat on a palm-lined channel", "Along the channel"),
    rooms.suite, rooms.bedroom,
    unsplash("1654530050931-3b02b28570c1", "A houseboat reflected in dark, still water", "Still water in the evening"),
  ],
  "mangrove-steps": [
    unsplash("1625721838087-c46e51c89558", "A small palm-covered island in pale water", "An island in the lagoon"),
    unsplash("1642667670006-6b3059ccf96d", "A white tiled-roof house with bougainvillea", "The garden side"),
    rooms.living, rooms.bedroom, rooms.kitchen,
  ],
  "coir-makers-cottage": [
    unsplash("1718613898021-838855f2e3c9", "A small blue cottage with a tiled roof among trees", "The cottage"),
    unsplash("1609828913552-f9138ed9e42d", "A houseboat between palms under a cloudy sky", "The lake path"),
    rooms.bedroom, rooms.kitchen,
    unsplash("1602216056096-3b40cc0c9944", "A thatched houseboat among coconut palms", "Boats through the palms"),
  ],
  "flamingo-point": [
    unsplash("1728209919338-c053bde25c95", "A boatman at the bow of a blue wooden boat", "Out on Chilika"),
    unsplash("1633530541201-139b32fa4ffa", "A white bird flying over a shore full of birds", "Winter birds"),
    rooms.bedroom, rooms.living,
    unsplash("1718696070531-7c34bee582db", "A small wooded island in a wide lake, from above", "An island in the lagoon"),
  ],

  // Forest
  "canopy-room": [
    unsplash("1781991173914-1e8369b5c373", "A wooden treehouse with a stair among green trees", "The room in the trees"),
    unsplash("1660294121284-2b0aa9c39bec", "Low sun through a green forest", "The forest floor in the morning"),
    rooms.bedroom, rooms.suite,
    unsplash("1656427025335-782b2a9a4719", "Clouds over forested hills and a river", "The hills beyond"),
  ],
  "sal-forest-lodge": [
    unsplash("1690792422227-95d9afa03027", "A tiger walking towards the camera", "On a drive in the reserve"),
    unsplash("1713703179050-057e92aef9d8", "A spotted deer stag among bushes", "A stag at the forest edge"),
    rooms.living, rooms.bedroom,
    unsplash("1713703178485-38d5ed0eeb33", "A grey langur sitting in dry grass", "A langur"),
  ],
  "river-bend-cabin": [
    unsplash("1627470646544-43edeabd1b5a", "A shallow stream through sunlit forest", "The stream by the cabin"),
    unsplash("1446714276218-bd84d334af98", "A leaning tree over a quiet green river", "The swimming bend"),
    rooms.bedroom, rooms.living,
    unsplash("1678365924276-f02b29287859", "A great hornbill on a branch", "A great hornbill"),
  ],
  "teak-lantern-camp": [
    unsplash("1631551221140-97f450f8f25d", "A canvas tent front with a table and two chairs", "The canvas room"),
    unsplash("1700562554203-5b8644512759", "A tiger resting among dry branches", "In the reserve"),
    rooms.suite, rooms.bedroom,
    unsplash("1713703178580-2103f58b4e76", "A peacock standing in dry grass", "A morning visitor"),
  ],
  "elephant-grass-house": [
    unsplash("1675296098616-53e3d4a1dd57", "Two one-horned rhinos in green grass", "Rhinos in the grassland"),
    unsplash("1679303485012-bff97ca1cbd2", "An elephant beside a forest track", "An elephant by the track"),
    rooms.living, rooms.bedroom,
    unsplash("1652885363231-b0cb27a13197", "An open jeep on a road through green trees", "The road to the gate"),
  ],
  "cardamom-loft": [
    unsplash("1644071301040-90f17a303c1d", "A road curving through tall green trees", "The road in"),
    unsplash("1551705459-5611b0d0b60e", "A spotted deer grazing", "Deer at the forest edge"),
    rooms.loft, rooms.bedroom,
    unsplash("1713692443742-ee3e505d9ccd", "Rounded green hills in low light", "The hills above town"),
  ],

  // City
  "blue-door-flat": [
    unsplash("1620563204920-ea65cb792533", "The pink facade of the Hawa Mahal in Jaipur", "The Hawa Mahal, in the old city"),
    unsplash("1715230632973-7cada441de83", "A cyclist on a wide street lined with pink buildings", "The bazaar road"),
    rooms.loft, rooms.bedroom, rooms.kitchen,
  ],
  "spice-yard-loft": [
    unsplash("1653924962856-c9d9579f02f0", "A lane between bright yellow and blue houses", "A lane in Fort Kochi"),
    unsplash("1590123732197-e7079d2ceb89", "A Chinese fishing net at sunset", "The fishing nets"),
    rooms.loft, rooms.bedroom,
    unsplash("1679022578185-c5df8eaa01df", "Shops along a narrow street", "Shops around the corner"),
  ],
  "lake-lane-rooms": [
    unsplash("1589901164570-f9de6556e1c1", "Udaipur's City Palace above the lake", "The City Palace from the water"),
    unsplash("1699949958644-64499c608946", "A carved white pavilion beside a lake with boats", "The lake at the end of the lane"),
    rooms.suite, rooms.bedroom,
    unsplash("1622462281019-f6118fc42e46", "The Lake Palace framed by a scalloped arch", "The Lake Palace through an arch"),
  ],
  "carved-pole-house": [
    unsplash("1712988377668-2bceb8aa0672", "A dark carved wooden door between carved pillars", "Carved wood in the old city"),
    unsplash("1741207730591-79ec31061e62", "Rows of carved stone pillars receding into a stepwell", "A stepwell near the city"),
    rooms.living, rooms.bedroom, rooms.kitchen,
  ],
  "tramline-flat": [
    unsplash("1779518080022-c2a5f0e0446f", "A blue and yellow tram on a Kolkata street", "The tram outside"),
    unsplash("1672850385838-77e37a588424", "Rickshaws and traffic on a misty Kolkata street", "The street early on"),
    rooms.loft, rooms.bedroom,
    unsplash("1716470061387-d32570b54e69", "A bus passing old colonial buildings", "Old buildings nearby"),
  ],
  "ghat-top-room": [
    unsplash("1706186839147-0d708602587b", "Sunlit ghats and boats on the Ganges at Varanasi", "The ghats from the river"),
    unsplash("1571536802807-30451e3955d8", "Boats moored below the ghats at dusk", "Boats at dusk"),
    rooms.suite, rooms.bedroom,
    unsplash("1715193678341-31634700f56b", "Priests raising lamps at a night ceremony", "The evening aarti"),
  ],
};

export function photosFor(slug: string): Photo[] {
  const photos = photosBySlug[slug];
  if (!photos?.length) throw new Error(`No seed photos for ${slug}`);
  return photos;
}
