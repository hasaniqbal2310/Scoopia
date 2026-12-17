// ===== Site settings =====
const SITE = {
  name: 'Scoopia',
  whatsapp: '923712345930',   // WhatsApp number (country code ke saath, bina +)
  currency: 'Rs',
  special: 'berry-splash'   // "Flavor of the Month" (home page countdown) - FLAVORS ka id
};

// ===== Sab flavors / products yahan hain. Price, naam, description yahan se badlein =====
// video wale 5 flavors home page ke "ek screen ek flavor" section mein dikhte hain
const FLAVORS = [
  { id: 'cherry-swirl',    name: 'Cherry Swirl',    desc: 'Silky soft serve ribbon topped with a ripe cherry.', price: 300, cat: 'fruity',    tag: 'Bestseller', img: 'images/poster-1.jpg', video: 'videos/ice-video-1.mp4', color: '#5a0f2c' },
  { id: 'strawberry-blast', name: 'Strawberry Blast', desc: 'Fresh strawberry cream bursting with real fruit.',   price: 320, cat: 'fruity',    tag: 'Fruity',     img: 'images/poster-2.jpg', video: 'videos/ice-video-2.mp4', color: '#7a1236' },
  { id: 'choco-crunch',    name: 'Choco Crunch',    desc: 'Rich cocoa, roasted nuts and a crunchy chocolate drizzle.', price: 350, cat: 'chocolate', tag: 'Popular', img: 'images/poster-3.jpg', video: 'videos/ice-video-3.mp4', color: '#3b1f14' },
  { id: 'vanilla-classic', name: 'Vanilla Classic', desc: 'Smooth, creamy and simple. The flavor everyone loves.', price: 280, cat: 'creamy',    tag: 'Classic',    img: 'images/poster-5.jpg', video: 'videos/ice-video-5.mp4', color: '#4a3418' },
  { id: 'berry-splash',    name: 'Berry Splash',    desc: 'Chocolate, berries and cream in one cold splash.',    price: 380, cat: 'fruity',    tag: 'New',        img: 'images/poster-7.jpg', video: 'videos/ice-video-7.mp4', color: '#8a1020' },

  { id: 'choco-splash',    name: 'Choco Splash',    desc: 'Dark chocolate scoops with a molten drizzle.',        price: 340, cat: 'chocolate', img: 'images/ice01.jpg' },
  { id: 'cookie-crunch',   name: 'Cookie Crunch',   desc: 'Vanilla cream with chocolate chunks.',                price: 330, cat: 'creamy',    img: 'images/ice02.jpg' },
  { id: 'dark-swirl',      name: 'Dark Swirl',      desc: 'Chocolate soft serve in a crisp waffle cone.',        price: 310, cat: 'chocolate', img: 'images/ice03.jpg' },
  { id: 'berry-triple',    name: 'Berry Triple',    desc: 'Vanilla, chocolate and strawberry together.',         price: 360, cat: 'fruity',    img: 'images/ice08.jpg' },
  { id: 'oreo-dream',      name: 'Oreo Dream',      desc: 'Cookies, cream and a chocolate river.',               price: 390, cat: 'creamy',    img: 'images/ice14.jpg' },
  { id: 'banana-split',    name: 'Banana Split',    desc: 'Nuts, cherry and caramel. The classic sundae.',       price: 420, cat: 'creamy',    img: 'images/ice12.jpg' },
  { id: 'caramel-twist',   name: 'Caramel Twist',   desc: 'Golden soft serve trio.',                             price: 330, cat: 'creamy',    img: 'images/ice26.jpg' },
  { id: 'rainbow-trio',    name: 'Rainbow Trio',    desc: 'Three cones, three moods, one happy you.',            price: 400, cat: 'fruity',    img: 'images/ice15.jpg' },
  { id: 'choco-bar',       name: 'Choco Bar',       desc: 'Crunchy nut coating over creamy vanilla.',            price: 220, cat: 'chocolate', img: 'images/ice16.jpg' },
  { id: 'cherry-sundae',   name: 'Cherry Sundae',   desc: 'Vanilla scoops, chocolate sauce and a cherry on top.', price: 370, cat: 'fruity',   img: 'images/ice07.jpg' },
  { id: 'checkered-choco', name: 'Cup of Choco',    desc: 'Plain and simple, chocolate in a cup.',               price: 260, cat: 'chocolate', img: 'images/ice18.jpg' },
  { id: 'sprinkle-cup',    name: 'Sprinkle Cup',    desc: 'Sprinkles, whipped cream and a wafer heart.',         price: 290, cat: 'creamy',    img: 'images/ice22.jpg' }
];

const money = (n) => `${SITE.currency} ${Number(n).toLocaleString()}`;

// ===== Customer reviews (home page slider) =====
const REVIEWS = [
  { name: 'Ayesha K.',  place: 'Karachi', stars: 5, text: 'The Cherry Swirl is unreal. Creamy, fruity and the portion is generous. My kids asked for it again the next day.' },
  { name: 'Hamza R.',   place: 'Karachi', stars: 5, text: 'Ordered a party box for my sister\'s birthday and everyone kept asking where it came from. Super fresh and delivered cold.' },
  { name: 'Sana M.',    place: 'Karachi', stars: 5, text: 'Choco Crunch is dangerously good. The crunch with the cocoa is perfect. I have already ordered it twice.' },
  { name: 'Bilal A.',   place: 'Karachi', stars: 5, text: 'I loved building my own sundae on the website. What arrived looked exactly like what I designed.' },
  { name: 'Fatima Z.',  place: 'Karachi', stars: 5, text: 'Strawberry Blast tastes like real strawberries, not syrup. Will definitely order again.' },
  { name: 'Usman T.',   place: 'Karachi', stars: 4, text: 'Ordering on WhatsApp was quick and they replied fast. Vanilla Classic is smooth and not too sweet.' }
];
