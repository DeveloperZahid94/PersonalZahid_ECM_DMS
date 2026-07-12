---
name: Gilded Orchard
colors:
  surface: '#131313'
  surface-dim: '#131313'
  surface-bright: '#393939'
  surface-container-lowest: '#0e0e0e'
  surface-container-low: '#1c1b1b'
  surface-container: '#201f1f'
  surface-container-high: '#2a2a2a'
  surface-container-highest: '#353534'
  on-surface: '#e5e2e1'
  on-surface-variant: '#d0c5af'
  inverse-surface: '#e5e2e1'
  inverse-on-surface: '#313030'
  outline: '#99907c'
  outline-variant: '#4d4635'
  surface-tint: '#e9c349'
  primary: '#f2ca50'
  on-primary: '#3c2f00'
  primary-container: '#d4af37'
  on-primary-container: '#554300'
  inverse-primary: '#735c00'
  secondary: '#e6bead'
  on-secondary: '#432a1f'
  secondary-container: '#5c4033'
  on-secondary-container: '#d4ad9c'
  tertiary: '#d0cdcd'
  on-tertiary: '#303030'
  tertiary-container: '#b4b2b2'
  on-tertiary-container: '#454545'
  error: '#ffb4ab'
  on-error: '#690005'
  error-container: '#93000a'
  on-error-container: '#ffdad6'
  primary-fixed: '#ffe088'
  primary-fixed-dim: '#e9c349'
  on-primary-fixed: '#241a00'
  on-primary-fixed-variant: '#574500'
  secondary-fixed: '#ffdbcc'
  secondary-fixed-dim: '#e6bead'
  on-secondary-fixed: '#2c160b'
  on-secondary-fixed-variant: '#5c4033'
  tertiary-fixed: '#e4e2e1'
  tertiary-fixed-dim: '#c8c6c5'
  on-tertiary-fixed: '#1b1c1c'
  on-tertiary-fixed-variant: '#474747'
  background: '#131313'
  on-background: '#e5e2e1'
  surface-variant: '#353534'
typography:
  display-lg:
    fontFamily: Playfair Display
    fontSize: 64px
    fontWeight: '700'
    lineHeight: 72px
    letterSpacing: -0.02em
  display-lg-mobile:
    fontFamily: Playfair Display
    fontSize: 40px
    fontWeight: '700'
    lineHeight: 48px
    letterSpacing: -0.01em
  headline-md:
    fontFamily: Playfair Display
    fontSize: 32px
    fontWeight: '600'
    lineHeight: 40px
  headline-sm:
    fontFamily: Playfair Display
    fontSize: 24px
    fontWeight: '600'
    lineHeight: 32px
  body-lg:
    fontFamily: Hanken Grotesk
    fontSize: 18px
    fontWeight: '400'
    lineHeight: 28px
  body-md:
    fontFamily: Hanken Grotesk
    fontSize: 16px
    fontWeight: '400'
    lineHeight: 24px
  label-md:
    fontFamily: Hanken Grotesk
    fontSize: 14px
    fontWeight: '600'
    lineHeight: 20px
    letterSpacing: 0.05em
  caption:
    fontFamily: Hanken Grotesk
    fontSize: 12px
    fontWeight: '400'
    lineHeight: 16px
rounded:
  sm: 0.125rem
  DEFAULT: 0.25rem
  md: 0.375rem
  lg: 0.5rem
  xl: 0.75rem
  full: 9999px
spacing:
  unit: 8px
  container-max: 1280px
  gutter: 24px
  margin-desktop: 64px
  margin-mobile: 20px
  section-gap: 120px
---

## Brand & Style

The design system is anchored in the concept of "Nature’s Treasure." It targets health-conscious, affluent consumers who view premium dry fruits as both a nutritional powerhouse and a gourmet indulgence. The brand personality is authoritative yet inviting—combining the wisdom of traditional harvesting with a modern, high-fashion aesthetic.

The visual style is a fusion of **Minimalism** and **Tactile Luxury**. It utilizes deep, immersive backgrounds to allow the natural textures of the product to take center stage. High-contrast typography and metallic accents create a sense of exclusivity, while generous whitespace ensures the experience feels airy and fresh rather than heavy. The UI should evoke the feeling of browsing a high-end apothecary or a luxury boutique.

## Colors

This design system utilizes a "Noir-Botanical" palette to emphasize premium quality.

- **Primary (Vibrant Gold):** Used sparingly for calls to action, highlights, and premium signifiers. It represents the "sun-kissed" nature of the product.
- **Secondary (Rich Walnut):** A deep, warm brown used for subtle containers, hover states, and to ground the primary gold.
- **Surface (Deep Charcoal):** The foundation of the UI, providing a sophisticated alternative to pure black, allowing for better depth perception.
- **Background (Obsidian):** A near-black base that makes the product photography "pop" with natural vibrance.

Accent colors for functional states (Success, Error) should be desaturated to maintain the sophisticated atmosphere.

## Typography

The typography strategy relies on a sharp contrast between the "Artisanal Serif" and the "Technical Sans."

- **Playfair Display** is used for all editorial headings and product names. It conveys heritage and luxury. In larger sizes, use the bold weight with tighter letter spacing for a high-fashion look.
- **Hanken Grotesk** handles all functional and body text. Its clean, geometric nature provides a modern counterpoint to the serif, ensuring maximum readability for nutritional information and logistical details.
- **Labels** should be rendered in uppercase with increased tracking to create a sense of organized, premium branding.

## Layout & Spacing

The layout follows a **Fixed Grid** model on desktop to maintain an editorial, magazine-like feel, and a **Fluid Grid** on mobile for accessibility.

- **Rhythm:** Use an 8px base scaling unit. Vertical spacing between sections should be generous (120px+) to emphasize exclusivity and prevent the interface from feeling "cluttered" like a discount e-commerce site.
- **Alignment:** Use a 12-column grid for desktop. Content should often be offset or asymmetrical to evoke a more artisanal, less "templated" appearance.
- **Mobile:** Reflow to a single column with 20px side margins. Key product images should span the full width of the viewport to maintain visual impact.

## Elevation & Depth

In this dark-themed design system, depth is created through **Tonal Layering** rather than traditional shadows.

- **Base Level:** Obsidian (#0A0A0A) background.
- **Mid Level:** Deep Charcoal containers (#1A1A1A) with very subtle 1px Walnut (#3D2B22) borders to define edges without adding visual weight.
- **Top Level:** Elements like modals or floating cards use a subtle "Inner Glow" (a 1px top border of Gold at 20% opacity) to simulate light hitting the edge of a premium object.
- **Shadows:** When necessary, use extremely large, diffused shadows with a Walnut tint (#120A05 at 40% opacity) to create a warm, organic lift rather than a cold, grey one.

## Shapes

The shape language is **Structured and Sophisticated**. 

- **Primary Radius:** A "Soft" approach (0.25rem) is used for most interactive elements. This keeps the look sharp and precise, avoiding the "bubbly" feel of consumer social apps.
- **Product Cards:** Use slightly more pronounced rounding (0.5rem) to soften the presentation of organic goods.
- **Interactive Elements:** Buttons and tags maintain crisp, near-sharp corners to reinforce the architectural, high-end nature of the brand.

## Components

### Buttons
- **Primary:** Solid Gold background with Walnut text. Sharp corners. No shadows.
- **Secondary:** Transparent background with a 1px Walnut border. Gold text on hover.
- **Tertiary/Ghost:** Gold text with an underline that expands from the center on hover.

### Cards
Product cards should have a subtle gradient background—from Charcoal at the bottom to a very dark Walnut at the top—to make the product photography feel integrated. Information is bottom-aligned with "Display" typography for the price.

### Inputs
Text fields are "Bottom-Line Only" style to mimic minimalist high-end stationery. The line glows Gold when the field is focused. Labels are small, uppercase Hanken Grotesk.

### Chips & Tags
Used for nutritional benefits (e.g., "High Fiber," "Organic"). These should be styled as "Pills" with a dark Walnut fill and low-opacity Gold text, looking like etched leather or premium seals.

### Specialized Components
- **Nutrition Grid:** A technical, clean table using monospaced numbers for calorie and nutrient counts, contrasting against the decorative serif headers.
- **Origin Map:** A simplified, monochromatic vector map showing where the fruit was sourced, using Gold pins.