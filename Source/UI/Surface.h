#pragma once

// Surfaces ("finishes") shared by the whole Dark series (Dark Hat, Bass, Keys, Kick, Snare).
// Pick one in the gear menu -> Surface. The choice is shared by every Dark plugin on this
// computer (a small file in your user folder), so the whole series always matches.
//
//  SOVIET   1970s Soviet oscilloscope: hammertone enamel case, brushed aluminium faceplates with
//           slotted screws, knurled bakelite knobs with aluminium inserts. Model plates С1-7x.
//  ATARI ST 1980s home computer: light warm-grey moulded plastic with a stippled matte texture,
//           thick rounded moulded edges, no screws, smooth dished knob caps.
//  CREAM    cream-enamelled steel lab gear: orange-peel enamel, glossy sheen, chrome dome rivets,
//           chrome-ringed knobs.
//
// The surfaces sit UNDER the plugin's own colours (accents, screens, cards, lit parts), which stay
// as they were; a finish only tints and textures the case and the panels.

#include <juce_graphics/juce_graphics.h>

namespace surface
{

enum Finish : int { Soviet = 0, Atari = 1, Cream = 2, kNumFinishes = 3 };

inline const char* finishName (int f)
{
    switch (f)
    {
        case Atari: return "Atari ST plastic";
        case Cream: return "Cream enamel metal";
        default:    return "Soviet oscilloscope";
    }
}

// ---- the chosen finish (shared by the whole series) ----------------------------------------------

inline juce::File finishFile()
{
    return juce::File::getSpecialLocation (juce::File::userApplicationDataDirectory)
             .getChildFile ("Amstermann").getChildFile ("Dark Series Surface.txt");
}

inline int& currentFinish()
{
    static int f = []
    {
        const auto file = finishFile();
        return file.existsAsFile() ? juce::jlimit (0, kNumFinishes - 1, file.loadFileAsString().trim().getIntValue()) : (int) Soviet;
    }();
    return f;
}

inline void setFinish (int f)
{
    currentFinish() = juce::jlimit (0, kNumFinishes - 1, f);
    const auto file = finishFile();
    file.getParentDirectory().createDirectory();
    file.replaceWithText (juce::String (currentFinish()));
}

// ---- textures ------------------------------------------------------------------------------------

struct Textures : private juce::DeletedAtShutdown
{
    juce::Image hammer, brushed, stipple, peel;

    Textures()
    {
        hammer  = makeDents (0x5C1, 650, 3.0f, 9.0f, 0.05f, 0.09f);    // hammertone: deep dents
        peel    = makeDents (0xC4E, 2600, 1.5f, 3.5f, 0.035f, 0.05f);  // orange peel: many shallow ones
        brushed = makeBrushed();
        stipple = makeStipple();
    }
    ~Textures() override { clearSingletonInstance(); }

    JUCE_DECLARE_SINGLETON_INLINE (Textures, false)

private:
    // Soft dents with a light rim and a dark centre, tiling without seams, plus a fine grain.
    static juce::Image makeDents (int seed, int count, float rMin, float rMax, float lightA, float darkA)
    {
        constexpr int N = 256;
        juce::Image img (juce::Image::ARGB, N, N, true);
        {
            juce::Graphics g (img);
            juce::Random rnd (seed);
            for (int i = 0; i < count; ++i)
            {
                const float x = rnd.nextFloat() * N, y = rnd.nextFloat() * N;
                const float r = rMin + rnd.nextFloat() * (rMax - rMin);
                const float a1 = lightA * (0.6f + 0.8f * rnd.nextFloat()), a2 = darkA * (0.6f + 0.8f * rnd.nextFloat());
                for (int dx = -1; dx <= 1; ++dx)
                    for (int dy = -1; dy <= 1; ++dy)
                    {
                        const float cx = x + (float) (dx * N), cy = y + (float) (dy * N);
                        if (cx + r < 0 || cx - r > N || cy + r < 0 || cy - r > N) continue;
                        // the dent: dark where it faces away from the light (bottom right) ...
                        g.setGradientFill (juce::ColourGradient (juce::Colours::black.withAlpha (a2), cx + r * 0.2f, cy + r * 0.2f,
                                                                 juce::Colours::transparentBlack, cx + r, cy + r, true));
                        g.fillEllipse (cx - r, cy - r, r * 2.0f, r * 2.0f);
                        // ... and a light rim facing the light (top left)
                        g.setGradientFill (juce::ColourGradient (juce::Colours::white.withAlpha (a1), cx - r * 0.55f, cy - r * 0.55f,
                                                                 juce::Colours::transparentWhite, cx, cy, true));
                        g.fillEllipse (cx - r, cy - r, r * 2.0f, r * 2.0f);
                    }
            }
        }
        addGrain (img, seed + 1, 0.16f, 0.04f);
        return img;
    }

    static void addGrain (juce::Image& img, int seed, float density, float alpha)
    {
        juce::Image::BitmapData bd (img, juce::Image::BitmapData::readWrite);
        juce::Random rnd (seed);
        for (int y = 0; y < img.getHeight(); ++y)
            for (int x = 0; x < img.getWidth(); ++x)
            {
                const float n = rnd.nextFloat();
                if (n < density)
                    bd.setPixelColour (x, y, bd.getPixelColour (x, y)
                                               .overlaidWith ((n < density * 0.5f ? juce::Colours::white : juce::Colours::black).withAlpha (alpha)));
            }
    }

    // Brushed aluminium: fine horizontal grain and longer streaks, tiling left to right.
    static juce::Image makeBrushed()
    {
        constexpr int W = 512, H = 128;
        juce::Image img (juce::Image::ARGB, W, H, true);
        juce::Graphics g (img);
        juce::Random rnd (0xA1);
        for (int y = 0; y < H; ++y)
        {
            g.setColour ((rnd.nextBool() ? juce::Colours::white : juce::Colours::black).withAlpha (rnd.nextFloat() * 0.045f));
            g.fillRect (0, y, W, 1);
        }
        for (int i = 0; i < 480; ++i)
        {
            const float y = (float) rnd.nextInt (H), x = rnd.nextFloat() * W, len = 20.0f + rnd.nextFloat() * 220.0f;
            g.setColour ((rnd.nextBool() ? juce::Colours::white : juce::Colours::black).withAlpha (0.02f + rnd.nextFloat() * 0.04f));
            g.fillRect (x, y, len, 1.0f);
            if (x + len > W) g.fillRect (x - W, y, len, 1.0f);   // wrap
        }
        return img;
    }

    // Moulded plastic: a dense, even stipple of tiny bumps (the matte "sandpaper" finish).
    static juce::Image makeStipple()
    {
        constexpr int N = 192;
        juce::Image img (juce::Image::ARGB, N, N, true);
        {
            juce::Graphics g (img);
            juce::Random rnd (0x57);
            for (int i = 0; i < 5200; ++i)
            {
                const float x = rnd.nextFloat() * N, y = rnd.nextFloat() * N, r = 0.6f + rnd.nextFloat() * 0.9f;
                g.setColour (juce::Colours::white.withAlpha (0.10f + 0.08f * rnd.nextFloat()));
                g.fillEllipse (x - r - 0.4f, y - r - 0.4f, r * 2.0f, r * 2.0f);
                g.setColour (juce::Colours::black.withAlpha (0.12f + 0.08f * rnd.nextFloat()));
                g.fillEllipse (x - r + 0.5f, y - r + 0.5f, r * 2.0f, r * 2.0f);
            }
        }
        addGrain (img, 0x58, 0.25f, 0.05f);
        return img;
    }
};

// ---- small parts ---------------------------------------------------------------------------------

// A slotted screw head (Soviet). angle = slot direction in radians.
inline void screw (juce::Graphics& g, juce::Point<float> c, float r, float angle, bool bright)
{
    const auto head = juce::Rectangle<float> (r * 2.0f, r * 2.0f).withCentre (c);
    g.setColour (juce::Colours::black.withAlpha (bright ? 0.35f : 0.65f));        // countersink
    g.fillEllipse (head.expanded (1.3f).translated (0.0f, 0.7f));
    g.setGradientFill (juce::ColourGradient (bright ? juce::Colour (0xfff2f4f6) : juce::Colour (0xffa9afb6), c.x - r * 0.5f, c.y - r * 0.6f,
                                             bright ? juce::Colour (0xff80868e) : juce::Colour (0xff2e3236), c.x + r * 0.6f, c.y + r * 0.8f, false));
    g.fillEllipse (head);
    g.setColour (juce::Colours::black.withAlpha (0.55f));
    g.drawEllipse (head, 0.6f);
    juce::Path slot;
    slot.addRectangle (-r * 0.85f, -0.6f, r * 1.7f, 1.2f);
    const auto tx = juce::AffineTransform::rotation (angle).translated (c.x, c.y);
    g.setColour (juce::Colour (0xff111214));
    g.fillPath (slot, tx);
    g.setColour (juce::Colours::white.withAlpha (bright ? 0.55f : 0.22f));
    g.fillPath (slot, tx.translated (0.0f, 1.0f));
}

// A chrome dome rivet (Cream).
inline void rivet (juce::Graphics& g, juce::Point<float> c, float r)
{
    const auto head = juce::Rectangle<float> (r * 2.0f, r * 2.0f).withCentre (c);
    g.setColour (juce::Colours::black.withAlpha (0.35f));
    g.fillEllipse (head.translated (0.4f, 1.0f).expanded (0.6f));
    g.setGradientFill (juce::ColourGradient (juce::Colours::white, c.x - r * 0.45f, c.y - r * 0.5f,
                                             juce::Colour (0xff5d6168), c.x + r * 0.7f, c.y + r * 0.9f, true));
    g.fillEllipse (head);
    g.setColour (juce::Colours::black.withAlpha (0.4f));
    g.drawEllipse (head, 0.5f);
    g.setColour (juce::Colours::white.withAlpha (0.9f));
    g.fillEllipse (juce::Rectangle<float> (r * 0.6f, r * 0.45f).withCentre ({ c.x - r * 0.3f, c.y - r * 0.4f }));
}

// ---- tints: the material's own colour, mixed into the theme colour ------------------------------

inline juce::Colour caseTint (int f)  { return f == Atari ? juce::Colour (0xffd9d4c7) : juce::Colour (0xffeee2c2); }
inline juce::Colour plateTint (int f) { return f == Atari ? juce::Colour (0xffe6e2d8) : juce::Colour (0xfff5ecd2); }
inline float tintAmount (int f, bool bright, bool plate)
{
    if (f == Soviet) return 0.0f;
    if (bright) return plate ? 0.55f : 0.65f;
    return plate ? 0.07f : 0.10f;   // in the dark theme the material only warms the black a little
}

// ---- the case ------------------------------------------------------------------------------------

inline void chassis (juce::Graphics& g, const juce::Path& area, bool bright)
{
    const int f = currentFinish();
    auto& tex = *Textures::getInstance();
    const auto b = area.getBounds();
    g.saveState();
    g.reduceClipRegion (area);

    if (const float tint = tintAmount (f, bright, false); tint > 0.0f)
    {
        g.setColour (caseTint (f).withAlpha (tint));
        g.fillPath (area);
    }

    switch (f)
    {
        case Atari:
            g.setTiledImageFill (tex.stipple, 0, 0, bright ? 0.55f : 0.42f);
            g.fillPath (area);
            break;
        case Cream:
            g.setTiledImageFill (tex.peel, 0, 0, bright ? 0.9f : 1.0f);
            g.fillPath (area);
            // glossy enamel: a broad soft reflection
            g.setGradientFill (juce::ColourGradient (juce::Colours::white.withAlpha (bright ? 0.28f : 0.06f), b.getX(), b.getY(),
                                                     juce::Colours::transparentWhite, b.getX() + b.getWidth() * 0.45f, b.getY() + b.getHeight() * 0.6f, false));
            g.fillPath (area);
            break;
        default:
            g.setTiledImageFill (tex.hammer, 0, 0, 1.0f);
            g.fillPath (area);
            g.setGradientFill (juce::ColourGradient (juce::Colours::white.withAlpha (bright ? 0.12f : 0.045f), b.getX(), b.getY(),
                                                     juce::Colours::transparentWhite, b.getCentreX(), b.getCentreY(), false));
            g.fillPath (area);
            break;
    }

    // the case edge: light along the top, a deep shadow along the bottom
    g.setGradientFill (juce::ColourGradient (juce::Colours::white.withAlpha (bright ? 0.6f : 0.12f), b.getX(), b.getY(),
                                             juce::Colours::black.withAlpha (bright ? 0.25f : 0.6f), b.getX(), b.getBottom(), false));
    g.strokePath (area, juce::PathStrokeType (3.0f));
    g.restoreState();
}

// ---- panels --------------------------------------------------------------------------------------

// Drawn before the panel: the shadow it casts on the case (raised plates / moulded parts).
inline void plateShadow (juce::Graphics& g, juce::Rectangle<float> r, float corner, bool bright)
{
    const int f = currentFinish();
    const float depth = f == Atari ? 3.0f : 2.4f;
    for (int i = 3; i >= 1; --i)
    {
        g.setColour (juce::Colours::black.withAlpha ((bright ? 0.06f : 0.16f) * (float) (4 - i) / 3.0f + (bright ? 0.03f : 0.08f)));
        g.fillRoundedRectangle (r.translated (0.0f, depth * (float) i / 3.0f).expanded ((float) i * 0.6f), corner + (float) i * 0.6f);
    }
}

// Drawn after the panel's own colour: material, edge and fixings.
inline void faceplate (juce::Graphics& g, juce::Rectangle<float> r, float corner, bool bright, bool withFixings = true)
{
    const int f = currentFinish();
    auto& tex = *Textures::getInstance();
    juce::Path shape;
    shape.addRoundedRectangle (r, corner);
    g.saveState();
    g.reduceClipRegion (shape);

    if (const float tint = tintAmount (f, bright, true); tint > 0.0f)
    {
        g.setColour (plateTint (f).withAlpha (tint));
        g.fillPath (shape);
    }

    switch (f)
    {
        case Atari:
            g.setTiledImageFill (tex.stipple, (int) r.getX(), (int) r.getY(), bright ? 0.4f : 0.32f);
            g.fillPath (shape);
            // a moulded part: the face curves away towards the edges
            g.setGradientFill (juce::ColourGradient (juce::Colours::white.withAlpha (bright ? 0.18f : 0.05f), r.getX(), r.getY(),
                                                     juce::Colours::black.withAlpha (bright ? 0.10f : 0.18f), r.getX(), r.getBottom(), false));
            g.fillPath (shape);
            break;
        case Cream:
            g.setTiledImageFill (tex.peel, (int) r.getX(), (int) r.getY(), bright ? 0.75f : 0.9f);
            g.fillPath (shape);
            g.setGradientFill (juce::ColourGradient (juce::Colours::white.withAlpha (bright ? 0.30f : 0.07f), r.getX(), r.getY(),
                                                     juce::Colours::transparentWhite, r.getX() + r.getWidth() * 0.35f, r.getY() + r.getHeight() * 0.7f, false));
            g.fillPath (shape);
            break;
        default:
            g.setTiledImageFill (tex.brushed, (int) r.getX(), (int) r.getY(), 1.0f);
            g.fillPath (shape);
            break;
    }
    g.restoreState();

    // edge: a bevel (Soviet: sharp machined edge, Atari: thick rounded moulding, Cream: chrome trim)
    if (f == Atari)
    {
        g.setGradientFill (juce::ColourGradient (juce::Colours::white.withAlpha (bright ? 0.85f : 0.16f), r.getX(), r.getY(),
                                                 juce::Colours::black.withAlpha (bright ? 0.30f : 0.55f), r.getX(), r.getBottom(), false));
        g.drawRoundedRectangle (r.reduced (2.0f), juce::jmax (1.0f, corner - 2.0f), 3.0f);
    }
    else if (f == Cream)
    {
        g.setGradientFill (juce::ColourGradient (juce::Colours::white.withAlpha (0.9f), r.getX(), r.getY(),
                                                 juce::Colour (0xff6b6f75).withAlpha (0.9f), r.getX(), r.getBottom(), false));
        g.drawRoundedRectangle (r.reduced (1.0f), juce::jmax (1.0f, corner - 1.0f), 1.6f);
    }
    else
    {
        g.setGradientFill (juce::ColourGradient (juce::Colours::white.withAlpha (bright ? 0.7f : 0.16f), r.getX(), r.getY(),
                                                 juce::Colours::black.withAlpha (bright ? 0.25f : 0.6f), r.getX(), r.getBottom(), false));
        g.drawRoundedRectangle (r.reduced (1.5f), juce::jmax (1.0f, corner - 1.5f), 1.8f);
    }

    if (! withFixings || f == Atari || r.getHeight() < 60.0f || r.getWidth() < 60.0f)
        return;
    const float in = 7.0f;
    int k = 0;
    for (auto p : { r.getTopLeft() + juce::Point<float> (in, in), r.getTopRight() + juce::Point<float> (-in, in),
                    r.getBottomLeft() + juce::Point<float> (in, -in), r.getBottomRight() + juce::Point<float> (-in, -in) })
    {
        if (f == Cream)
            rivet (g, p, 2.8f);
        else
            screw (g, p, 3.2f, std::fmod (p.x * 0.37f + p.y * 0.71f + (float) k++ * 1.3f, juce::MathConstants<float>::pi), bright);
    }
}

// ---- knobs ---------------------------------------------------------------------------------------

inline void knobCap (juce::Graphics& g, juce::Rectangle<float> cap)
{
    const int f = currentFinish();
    const auto c = cap.getCentre();
    const float r = cap.getWidth() * 0.5f;
    if (r < 8.0f) return;

    if (f == Atari)
    {
        // a smooth plastic cap with a dished (concave) top
        g.setGradientFill (juce::ColourGradient (juce::Colours::black.withAlpha (0.55f), c.x, c.y - r * 0.6f,
                                                 juce::Colours::white.withAlpha (0.10f), c.x, c.y + r * 0.6f, false));
        g.fillEllipse (cap.reduced (r * 0.18f));
        g.setColour (juce::Colours::white.withAlpha (0.18f));
        g.drawEllipse (cap.reduced (0.8f), 1.2f);
        return;
    }

    if (f == Cream)
    {
        // a chrome skirt ring around the black cap, and a small cream centre
        g.setGradientFill (juce::ColourGradient (juce::Colours::white, c.x - r, c.y - r,
                                                 juce::Colour (0xff4b4f55), c.x + r, c.y + r, false));
        g.drawEllipse (cap.reduced (1.2f), 2.4f);
        const float ri = r * 0.36f;
        const auto ins = juce::Rectangle<float> (ri * 2.0f, ri * 2.0f).withCentre (c);
        g.setGradientFill (juce::ColourGradient (juce::Colour (0xfffbf3dc), ins.getX(), ins.getY(),
                                                 juce::Colour (0xffb8ab88), ins.getRight(), ins.getBottom(), false));
        g.fillEllipse (ins);
        g.setColour (juce::Colours::black.withAlpha (0.5f));
        g.drawEllipse (ins, 0.7f);
        return;
    }

    // Soviet: knurled bakelite rim and an aluminium insert with a turned finish
    const int ridges = juce::jlimit (24, 60, (int) (r * 2.2f));
    for (int i = 0; i < ridges; ++i)
    {
        const float a = juce::MathConstants<float>::twoPi * (float) i / (float) ridges;
        const auto dir = juce::Point<float> (std::sin (a), -std::cos (a));
        const auto p0 = c + dir * (r * 0.78f), p1 = c + dir * (r - 0.8f);
        const float lit = 0.5f + 0.5f * -dir.y;
        g.setColour (juce::Colours::white.withAlpha (0.07f + 0.16f * lit));
        g.drawLine ({ p0, p1 }, 1.1f);
    }
    g.setColour (juce::Colours::black.withAlpha (0.7f));
    g.drawEllipse (cap.reduced (r * 0.22f), 0.9f);

    const float ri = r * 0.42f;
    const auto ins = juce::Rectangle<float> (ri * 2.0f, ri * 2.0f).withCentre (c);
    g.setGradientFill (juce::ColourGradient (juce::Colour (0xff9aa0a7), ins.getX(), ins.getY(),
                                             juce::Colour (0xff272a2f), ins.getRight(), ins.getBottom(), false));
    g.fillEllipse (ins);
    for (float k = 0.25f; k < 1.0f; k += 0.25f)
    {
        g.setColour (juce::Colours::white.withAlpha (0.08f));
        g.drawEllipse (ins.reduced (ri * k * 0.9f), 0.6f);
    }
    g.setColour (juce::Colours::black.withAlpha (0.75f));
    g.drawEllipse (ins, 0.9f);
    g.setColour (juce::Colours::white.withAlpha (0.22f));
    g.drawEllipse (ins.reduced (0.8f).translated (-0.3f, -0.3f), 0.5f);
}

// ---- engraved model designation under the plugin name -------------------------------------------

// Every plugin is a model of the series; the name changes with the finish:
//  Soviet  "МОД. С1-71"  (С1 = the Soviet oscilloscope class)
//  Atari   "MODEL ST-71"
//  Cream   "MODEL LAB 71"
inline juce::String modelName (const char* number)
{
    switch (currentFinish())
    {
        case Atari: return "ST-" + juce::String (number);
        case Cream: return "LAB " + juce::String (number);
        default:    return juce::String (juce::CharPointer_UTF8 ("\xd0\xa1")) + "1-" + number;
    }
}

inline juce::String modelLabel (const char* number)
{
    return (currentFinish() == Soviet ? juce::String (juce::CharPointer_UTF8 ("\xd0\x9c\xd0\x9e\xd0\x94. ")) : juce::String ("MODEL "))
           + modelName (number);
}

inline void modelPlate (juce::Graphics& g, const juce::String& model, juce::Rectangle<float> area, juce::Font font, juce::Colour ink)
{
    g.setFont (font);
    g.setColour (juce::Colours::black.withAlpha (0.5f));
    g.drawText (model, area.translated (0.0f, -0.6f), juce::Justification::centredLeft);
    g.setColour (ink);
    g.drawText (model, area, juce::Justification::centredLeft);
}

} // namespace surface
