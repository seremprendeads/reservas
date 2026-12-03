import {
  Star, Wrench, Palette, Zap, Shield, Clock, Heart, Award, CheckCircle,
  Globe, Phone, Mail, MapPin, Users, TrendingUp, Target, Smile, Coffee,
  BookOpen, Camera, Music, Scissors, Dumbbell, Leaf, Sun, Moon, Droplets,
  Flame, Sparkles, Crown, Gem, Diamond, Triangle, Circle, Square,
  Hexagon, Pentagon, Instagram, Facebook, ExternalLink,
} from 'lucide-react';

type IconComponent = React.ComponentType<{ className?: string; style?: React.CSSProperties }>;

const ICON_MAP: Record<string, IconComponent> = {
  Star, Wrench, Palette, Zap, Shield, Clock, Heart, Award, CheckCircle,
  Globe, Phone, Mail, MapPin, Users, TrendingUp, Target, Smile, Coffee,
  BookOpen, Camera, Music, Scissors, Dumbbell, Leaf, Sun, Moon, Droplets,
  Flame, Sparkles, Crown, Gem, Diamond, Triangle, Circle, Square,
  Hexagon, Pentagon, Instagram, Facebook, ExternalLink,
};

export function getLucideIcon(name: string | undefined | null): IconComponent {
  return (name && ICON_MAP[name]) || Star;
}
