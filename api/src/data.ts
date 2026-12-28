import { moreListings } from "./more-listings.js";
import { photosFor } from "./photos.js";
import type { Listing } from "./types.js";

// Sample data. Every home, host and review here is invented.
const homes: Omit<Listing, "photos">[] = [
  {
    slug: "saltline-house", name: "Saltline House", place: "Agonda", state: "Goa", land: "coast", kind: "Whole house",
    price: 8400, cleaning: 900, guests: 6, bedrooms: 3, beds: 4, baths: 2,
    arrival: { from: "Canacona station", time: "20 min by car" },
    summary: "A laterite house one coconut grove back from the sand.",
    about: [
      "The front step faces west, so evenings tend to happen there. The beach is a four-minute walk through the grove, and you can hear it from every bedroom.",
      "The kitchen is set up for people who cook: a stone grinder, a deep sink for cleaning fish, and a list of who sells what on which morning.",
    ],
    amenities: ["Ceiling fans and AC", "Full kitchen", "Outdoor shower", "Wi-Fi, 80 Mbps", "Parking for two", "Washing machine"],
    rules: ["Quiet outside after 10 pm", "Dogs welcome", "No smoking indoors"],
    host: { name: "Merlyn", since: 2019, note: "Lives two houses down and leaves a loaf of poee on the first morning." },
    reviews: [
      { name: "Aarav", month: "November 2026", stars: 5, text: "We planned day trips and then took none of them. The step really is the best room in the house." },
      { name: "Ishita", month: "October 2026", stars: 5, text: "Kitchen had everything. Two cots were set up for the children before we asked." },
      { name: "Tom", month: "March 2026", stars: 4, text: "Beautiful and quiet. Bring a torch for the path back from the beach." },
    ],
  },
  {
    slug: "the-net-loft", name: "The Net Loft", place: "Gokarna", state: "Karnataka", land: "coast", kind: "Studio",
    price: 3600, cleaning: 400, guests: 2, bedrooms: 1, beds: 1, baths: 1,
    arrival: { from: "Gokarna Road station", time: "20 min by auto" },
    summary: "One room above a boat shed, with a sea-facing desk.",
    about: [
      "Nets used to be mended up here, which is why the windows are so wide. Now there's a bed, a long desk and a two-ring stove.",
      "The stairs are steep and the boats leave early. If you like both of those facts, you'll like the loft.",
    ],
    amenities: ["Ceiling fan", "Two-ring stove", "Work desk", "Wi-Fi, 50 Mbps", "Hot water", "Shared terrace"],
    rules: ["Steep stairs, not suited to small children", "No parties", "No smoking indoors"],
    host: { name: "Ganesh", since: 2022, note: "Still fishes most mornings and will take you along if you're up by five." },
    reviews: [
      { name: "Naina", month: "December 2026", stars: 5, text: "Got more work done in four days here than in a month at home." },
      { name: "Joel", month: "September 2026", stars: 4, text: "Boats start at 4:30 am, as promised. Great room, great light." },
    ],
  },
  {
    slug: "deodar-cottage", name: "Deodar Cottage", place: "Tirthan Valley", state: "Himachal Pradesh", land: "hills", kind: "Whole cottage",
    price: 5200, cleaning: 600, guests: 4, bedrooms: 2, beds: 3, baths: 1,
    arrival: { from: "Bhuntar airport", time: "2 hr by car" },
    summary: "Stone and cedar, ten steps above a cold green river.",
    about: [
      "Built the old way, with timber laced between stone. The walls are thick enough that you'll forget the river until you open a window.",
      "There's a wood stove in the main room and enough dry wood stacked for the week. The last 200 metres are on foot; someone will help with bags.",
    ],
    amenities: ["Wood stove", "Heated blankets", "Kitchen", "River access", "Wi-Fi, 30 Mbps", "Home-cooked dinners on request"],
    rules: ["200 m walk from the road", "Pets welcome", "No loud music"],
    host: { name: "Hemlata", since: 2018, note: "Runs the orchard behind the cottage. Apples are ready from August." },
    reviews: [
      { name: "Rohan", month: "November 2026", stars: 5, text: "Read a whole novel by the stove. Dinner of siddu and ghee was the best meal of the trip." },
      { name: "Clara", month: "June 2026", stars: 5, text: "The river is right there. We fell asleep to it with the window open." },
      { name: "Dev", month: "April 2026", stars: 5, text: "Warm, spotless, and very well looked after." },
    ],
  },
  {
    slug: "five-peaks-homestay", name: "Five Peaks Homestay", place: "Munsiyari", state: "Uttarakhand", land: "hills", kind: "Room in a home",
    price: 2400, cleaning: 200, guests: 3, bedrooms: 1, beds: 2, baths: 1,
    arrival: { from: "Kathgodam station", time: "11 hr by road" },
    summary: "A family home that looks straight across at the snowline.",
    about: [
      "It takes a full day to get here. Then you wake up, open the shutters, and see why people do it.",
      "Meals are eaten with the family in the kitchen, which is also the warmest room. There are three good walks that start at the gate.",
    ],
    amenities: ["Breakfast and dinner included", "Hot water bottles", "Trek guidance", "Mobile signal, no Wi-Fi", "Parking", "Library shelf"],
    rules: ["Meals at fixed times", "Shoes off indoors", "No smoking"],
    host: { name: "Kundan", since: 2020, note: "A retired schoolteacher who knows every trail in the area." },
    reviews: [
      { name: "Meher", month: "October 2026", stars: 5, text: "The view needs no help from me. The rajma does deserve a mention." },
      { name: "Arnav", month: "May 2026", stars: 4, text: "Long road, worth it. Pack more layers than you think." },
    ],
  },
  {
    slug: "khejri-courtyard", name: "Khejri Courtyard", place: "Khuri", state: "Rajasthan", land: "desert", kind: "Mud house",
    price: 4100, cleaning: 500, guests: 4, bedrooms: 2, beds: 3, baths: 2,
    arrival: { from: "Jaisalmer station", time: "1 hr by car" },
    summary: "Round mud rooms around a courtyard, dunes past the back wall.",
    about: [
      "The rooms were plastered by hand by the women of the house, and they redo the patterns every winter. They stay cool until well into the afternoon.",
      "Beds can be carried up to the roof at night. On a moonless night you won't need any other plan.",
    ],
    amenities: ["Rooftop beds", "Desert cooler", "Breakfast included", "Camel walks nearby", "Attached bathrooms", "Parking"],
    rules: ["Please save water", "No plastic bottles", "Quiet after 11 pm"],
    host: { name: "Sawai", since: 2017, note: "Grew up in this courtyard and tells its stories well." },
    reviews: [
      { name: "Leela", month: "December 2026", stars: 5, text: "Slept on the roof both nights. I have never seen that many stars." },
      { name: "Marco", month: "February 2026", stars: 5, text: "Peaceful, generous, and beautiful in a way photos miss." },
    ],
  },
  {
    slug: "red-gate-haveli", name: "Red Gate Haveli", place: "Bikaner", state: "Rajasthan", land: "desert", kind: "Floor of a haveli",
    price: 6700, cleaning: 700, guests: 5, bedrooms: 2, beds: 3, baths: 2,
    arrival: { from: "Bikaner Junction", time: "15 min by auto" },
    summary: "The upper floor of a merchant's house, carved in red stone.",
    about: [
      "You get the whole first floor, including the long balcony over the lane. The carving on the outside took two generations to finish.",
      "Downstairs is a working sweet shop. This is either a warning or an invitation.",
    ],
    amenities: ["Air conditioning", "Balcony over the lane", "Kitchenette", "Wi-Fi, 100 Mbps", "Roof terrace", "Airport and station pick-up"],
    rules: ["No drilling or hanging on the walls", "No smoking", "Children welcome"],
    host: { name: "Yamini", since: 2021, note: "Restores old houses and will happily show you how the lime plaster is made." },
    reviews: [
      { name: "Farah", month: "November 2026", stars: 5, text: "Like staying inside a jewellery box. The balcony at dusk is unforgettable." },
      { name: "Nikhil", month: "January 2026", stars: 4, text: "Gorgeous building. The lane is lively until about ten." },
    ],
  },
  {
    slug: "slow-water-boat", name: "Slow Water Boat", place: "Kumarakom", state: "Kerala", land: "backwater", kind: "Houseboat",
    price: 11200, cleaning: 1200, guests: 4, bedrooms: 2, beds: 2, baths: 2,
    arrival: { from: "Kottayam station", time: "35 min by car" },
    summary: "A two-cabin rice boat with a cook and nowhere to be.",
    about: [
      "The hull carried rice for thirty years before anyone thought to put beds in it. It moves at about walking pace and ties up before dark.",
      "Three meals a day are cooked on board. The front deck has two cane chairs, and people get attached to them.",
    ],
    amenities: ["All meals included", "Crew of two", "Air-conditioned cabins", "Shaded deck", "Life jackets for all ages", "Private bathrooms"],
    rules: ["Board by 1 pm", "Life jackets on deck for children", "No swimming from the boat"],
    host: { name: "Biju", since: 2016, note: "Has been on these canals since before he could swim." },
    reviews: [
      { name: "Sana", month: "December 2026", stars: 5, text: "Karimeen for lunch, a nap, then the sun going down over the paddy. Perfect." },
      { name: "Peter", month: "August 2026", stars: 5, text: "The crew were wonderful with my parents. Everything felt easy." },
      { name: "Gauri", month: "January 2026", stars: 5, text: "The slowest day of our year and the one we talk about most." },
    ],
  },
  {
    slug: "canal-end-cabin", name: "Canal End Cabin", place: "Munroe Island", state: "Kerala", land: "backwater", kind: "Cabin",
    price: 3100, cleaning: 350, guests: 2, bedrooms: 1, beds: 1, baths: 1,
    arrival: { from: "Munroturuttu station", time: "10 min by auto" },
    summary: "A small wooden cabin where the footpath stops and the water starts.",
    about: [
      "The path ends at the door, so the only people who pass are in canoes. One of those canoes is yours for the stay.",
      "High tide comes within a metre of the step. It has done so for sixty years and has yet to come in.",
    ],
    amenities: ["Canoe included", "Mosquito nets", "Breakfast included", "Fan", "Hammock", "Mobile signal, no Wi-Fi"],
    rules: ["Life jackets in the canoe", "Shoes off indoors", "No parties"],
    host: { name: "Suma", since: 2021, note: "Weaves coir rope next door and gives a lesson to anyone who asks." },
    reviews: [
      { name: "Kabir", month: "October 2026", stars: 5, text: "Paddled out at six each morning and saw a kingfisher every time." },
      { name: "Anne", month: "July 2026", stars: 4, text: "Simple and lovely. Bring your own coffee if you're particular." },
    ],
  },
  {
    slug: "canopy-room", name: "The Canopy Room", place: "Wayanad", state: "Kerala", land: "forest", kind: "Treehouse",
    price: 7300, cleaning: 700, guests: 2, bedrooms: 1, beds: 1, baths: 1,
    arrival: { from: "Kozhikode station", time: "3 hr by car" },
    summary: "A room twelve metres up a fig tree, on a coffee estate.",
    about: [
      "You reach it by a walkway from the slope, so there are no ladders. After rain the clouds come through at floor level.",
      "The estate still grows coffee and pepper. A flask of the former is left at the end of the walkway at seven.",
    ],
    amenities: ["Walkway access", "Hot shower", "Breakfast included", "Binoculars", "Estate walks", "Wi-Fi at the main house"],
    rules: ["Guests over 12 only", "No open flames", "No drones"],
    host: { name: "Thomas", since: 2019, note: "Third generation on the estate, first to sleep in the tree." },
    reviews: [
      { name: "Ritika", month: "September 2026", stars: 5, text: "Hornbills at breakfast. I don't know what else to tell you." },
      { name: "Samir", month: "March 2026", stars: 5, text: "Steady even in wind, very private, and the coffee is superb." },
    ],
  },
  {
    slug: "sal-forest-lodge", name: "Sal Forest Lodge", place: "Pench", state: "Madhya Pradesh", land: "forest", kind: "Whole lodge",
    price: 9800, cleaning: 1100, guests: 8, bedrooms: 4, beds: 6, baths: 4,
    arrival: { from: "Nagpur airport", time: "2.5 hr by car" },
    summary: "Four bedrooms and a long table at the edge of the sal trees.",
    about: [
      "Made for two families or one large one. The bedrooms are in pairs at either end, with the kitchen and the long table in between.",
      "The reserve gate is fifteen minutes away. Permits sell out, so tell us your dates early and we'll help you apply.",
    ],
    amenities: ["Cook on site", "Plunge pool", "Safari permit help", "Air conditioning", "Fire pit", "Wi-Fi, 40 Mbps"],
    rules: ["Stay inside the fence after dark", "No pets", "No loud music"],
    host: { name: "Vasudha", since: 2018, note: "A field biologist who can name most of what you'll hear at night." },
    reviews: [
      { name: "Priyanka", month: "November 2026", stars: 5, text: "Three generations, eight people, no arguments about bathrooms." },
      { name: "Hugo", month: "April 2026", stars: 4, text: "Hot in April but the pool helped. We heard a leopard the first night." },
    ],
  },
  {
    slug: "blue-door-flat", name: "Blue Door Flat", place: "Jaipur", state: "Rajasthan", land: "city", kind: "Whole flat",
    price: 4600, cleaning: 500, guests: 4, bedrooms: 2, beds: 2, baths: 2,
    arrival: { from: "Jaipur Junction", time: "20 min by auto" },
    summary: "A bright second-floor flat behind the block printers' lane.",
    about: [
      "The lane below has been printing cloth for longer than anyone can prove. You'll hear the blocks start around nine.",
      "Inside it's calm: white walls, printed curtains, and a kitchen table big enough to spread out a map.",
    ],
    amenities: ["Air conditioning", "Full kitchen", "Wi-Fi, 150 Mbps", "Washing machine", "Roof access", "Lift"],
    rules: ["No parties", "No smoking indoors", "Quiet after 10 pm"],
    host: { name: "Zoya", since: 2020, note: "Designs textiles and keeps a very good list of lunch places." },
    reviews: [
      { name: "Ananya", month: "December 2026", stars: 5, text: "Ideal base. The lunch list alone is worth the booking." },
      { name: "Felix", month: "October 2026", stars: 4, text: "Comfortable and easy to find. The roof is a real bonus." },
    ],
  },
  {
    slug: "spice-yard-loft", name: "Spice Yard Loft", place: "Fort Kochi", state: "Kerala", land: "city", kind: "Loft",
    price: 5900, cleaning: 600, guests: 3, bedrooms: 1, beds: 2, baths: 1,
    arrival: { from: "Ernakulam Junction", time: "40 min by car" },
    summary: "High ceilings in an old pepper warehouse near the ferry.",
    about: [
      "On humid days the beams still smell faintly of pepper. The sleeping platform is up a short stair, with a day bed below.",
      "The ferry is a six-minute walk away and costs almost nothing. It's the best way to see the harbour.",
    ],
    amenities: ["Air conditioning", "Kitchen", "Wi-Fi, 120 Mbps", "Bicycles", "Record player", "Work desk"],
    rules: ["Sleeping platform has a low rail", "No smoking", "No parties"],
    host: { name: "Irene", since: 2023, note: "An architect who spent two years bringing the building back." },
    reviews: [
      { name: "Vikram", month: "November 2026", stars: 5, text: "Took the bikes out at sunrise and had the whole waterfront to ourselves." },
      { name: "Lucia", month: "February 2026", stars: 5, text: "A stunning space, and Irene thought of everything." },
    ],
  },
  ...moreListings,
];

export const listings: Listing[] = homes.map((home) => ({ ...home, photos: photosFor(home.slug) }));
