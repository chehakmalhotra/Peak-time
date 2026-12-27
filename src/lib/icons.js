// Standalone SVG files imported as raw inline strings so CSS custom properties
// (--g0..--g3, --hit, --disc-c) and .disc spin animations work natively.
import heroSvg from '../assets/svg/hero.svg?raw';
import vinylSvg from '../assets/svg/vinyl.svg?raw';
import shopSvg from '../assets/svg/spot-shop.svg?raw';
import dipSvg from '../assets/svg/spot-dip.svg?raw';
import studioSvg from '../assets/svg/spot-studio.svg?raw';
import gigSvg from '../assets/svg/spot-gig.svg?raw';
import wedSvg from '../assets/svg/spot-wed.svg?raw';
import gearSvg from '../assets/svg/spot-gear.svg?raw';
import usbSvg from '../assets/svg/spot-usb.svg?raw';
import viralSvg from '../assets/svg/spot-viral.svg?raw';

export const HERO_SVG = heroSvg;
export const VINYL_SVG = vinylSvg;

export const SPOT_ICONS = {
  shop: shopSvg,
  dip: dipSvg,
  studio: studioSvg,
  gig: gigSvg,
  wed: wedSvg,
  gear: gearSvg,
  usb: usbSvg,
  viral: viralSvg,
};
