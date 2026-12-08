import {
  Baby,
  Bike,
  BookOpen,
  CalendarDays,
  Camera,
  Coffee,
  Cpu,
  Dice5,
  Dumbbell,
  Film,
  Footprints,
  GraduationCap,
  Handshake,
  HeartPulse,
  Megaphone,
  Music,
  Package,
  Palette,
  PartyPopper,
  PawPrint,
  Plane,
  Refrigerator,
  Shirt,
  ShoppingBag,
  ShoppingBasket,
  Smartphone,
  Sofa,
  Sprout,
  Store,
  Trophy,
  Users,
  Utensils,
  Lamp,
  Leaf,
  Sparkles,
  ChartBar,
  CircleQuestionMark,
  Image as ImageIcon,
  MessageSquare,
  ThumbsUp,
} from 'lucide-react-native';
import { moduleColors } from './theme';

// The app's sections. Search and onboarding render from this array, so a
// section cannot appear in one place and not another. Ids stay stable (they
// key data and saved items); titles and routes follow the design's tabs.
export const MODULES = [
  {
    id: 'buysell',
    title: 'Market',
    subtitle: 'Buy and sell with neighbours',
    route: 'Market',
    icon: ShoppingBag,
    get color() {
      return moduleColors.buysell.color;
    },
    get tint() {
      return moduleColors.buysell.tint;
    },
  },
  {
    id: 'shops',
    title: 'Shops',
    subtitle: 'Local shops, open now and nearby',
    route: 'Shops',
    icon: Store,
    get color() {
      return moduleColors.shops.color;
    },
    get tint() {
      return moduleColors.shops.tint;
    },
  },
  {
    id: 'community',
    title: 'Feed',
    subtitle: 'Updates, alerts and questions',
    route: 'Feed',
    icon: Users,
    get color() {
      return moduleColors.community.color;
    },
    get tint() {
      return moduleColors.community.tint;
    },
  },
  {
    id: 'activities',
    title: 'Activities & events',
    subtitle: 'Games to join and things to do',
    route: 'Events',
    icon: CalendarDays,
    get color() {
      return moduleColors.activities.color;
    },
    get tint() {
      return moduleColors.activities.tint;
    },
  },
  {
    id: 'meetlocals',
    title: 'Meet',
    subtitle: 'Neighbours who share your interests',
    route: 'MeetLocals',
    icon: Handshake,
    get color() {
      return moduleColors.meetlocals.color;
    },
    get tint() {
      return moduleColors.meetlocals.tint;
    },
  },
];

export const moduleById = (id) => MODULES.find((m) => m.id === id);

const ICONS = {
  listing: {
    electronics: Smartphone,
    furniture: Sofa,
    home: Lamp,
    fashion: Shirt,
    books: BookOpen,
    sports: Bike,
    appliances: Refrigerator,
    other: Package,
  },
  shop: {
    grocery: ShoppingBasket,
    fashion: Shirt,
    electronics: Smartphone,
    home: Lamp,
    sports: Dumbbell,
    health: HeartPulse,
    books: BookOpen,
    other: Store,
  },
  activity: {
    fitness: Footprints,
    workshops: GraduationCap,
    arts: Palette,
    family: Baby,
    markets: ShoppingBasket,
    social: Coffee,
    sports: Trophy,
    other: PartyPopper,
  },
  post: {
    question: CircleQuestionMark,
    recommendation: ThumbsUp,
    discussion: MessageSquare,
    announcement: Megaphone,
    poll: ChartBar,
    image: ImageIcon,
  },
  interest: {
    fitness: Dumbbell,
    running: Footprints,
    cycling: Bike,
    yoga: Leaf,
    reading: BookOpen,
    cooking: Utensils,
    food: Coffee,
    gardening: Sprout,
    photography: Camera,
    music: Music,
    art: Palette,
    pets: PawPrint,
    tech: Cpu,
    boardgames: Dice5,
    parenting: Baby,
    volunteering: Handshake,
    travel: Plane,
    movies: Film,
  },
};

export const iconFor = (kind, id) => ICONS[kind]?.[id] || Sparkles;
