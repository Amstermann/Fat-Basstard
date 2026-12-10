// The 25 selectable Tofalos layouts. A layout only decides arrangement, control style and size;
// colours come from the theme (Theme.h), so the dark series theme can be swapped in without touching these.
#pragma once
#include "ParamTable.h"

namespace tofalos {

enum class Arrange { Rows, Columns, Strip, Tabs, SideTabs, Focus };
enum class Ctl { Knob, Arc, Mini, VFader, HFader, Bar };

struct LayoutDef {
    const char* name;
    int width, height;
    Arrange arrange;
    std::vector<std::vector<Section>> groups;   // rows / columns / tab pages; for Focus: groups[0] = hero, the rest fill the side grid
    Ctl style;
    Ctl heroStyle = Ctl::Arc;                    // Focus only
    bool sideHeader = false;                     // title bar on the left instead of the top
    bool cards = true;                           // sections drawn as raised cards (false: flat with dividers)
};

inline const std::vector<LayoutDef>& layouts() {
    using S = Section;
    const S O = S::Osc, B = S::OscB, U = S::Sub, F = S::Filter, D = S::Drive, A = S::AmpEnv, E = S::FiltEnv, P = S::Pitch, L = S::Lfo, M = S::Master;
    static const std::vector<LayoutDef> l = {
        { "01 Classic Rack",      1040, 720, Arrange::Rows,     { {O, B, U}, {F, D}, {A, E}, {P, L, M} }, Ctl::Knob },
        { "02 Signal Flow",       1560, 440, Arrange::Strip,    { {O, B, U, F, D, A, E, P, L, M} }, Ctl::Mini },
        { "03 Four Columns",      1120, 720, Arrange::Columns,  { {O, B}, {U, F, D}, {A, E}, {P, L, M} }, Ctl::Knob },
        { "04 Mixing Desk",       1380, 640, Arrange::Columns,  { {O}, {B}, {U, D, M}, {F}, {A}, {E}, {P}, {L} }, Ctl::VFader, Ctl::Arc, true, false },
        { "05 Four Tabs",          860, 580, Arrange::Tabs,     { {O, B, U}, {F, D}, {A, E}, {P, L, M} }, Ctl::Arc },
        { "06 Filter Focus",      1180, 720, Arrange::Focus,    { {F}, {O, B}, {U, D}, {A, E}, {P, L}, {M} }, Ctl::Mini, Ctl::Arc },
        { "07 Compact",            880, 540, Arrange::Rows,     { {O, B, U, F, D}, {A, E, P, L, M} }, Ctl::Mini },
        { "08 Slider Sheet",      1040, 860, Arrange::Rows,     { {O, B}, {U, F}, {D, A}, {E, P}, {L, M} }, Ctl::HFader },
        { "09 Twin Panels",       1220, 700, Arrange::Columns,  { {O, B, U, D, M}, {F, A, E, P, L} }, Ctl::Arc },
        { "10 Envelope Studio",   1180, 740, Arrange::Focus,    { {A, E}, {O, B}, {U, F}, {D, P}, {L, M} }, Ctl::Mini, Ctl::VFader },
        { "11 Tower",              600, 1180, Arrange::Rows,    { {O}, {B}, {U, D}, {F}, {A}, {E}, {P}, {L, M} }, Ctl::Mini, Ctl::Arc, false },
        { "12 Wide Grid",         1440, 640, Arrange::Rows,     { {O, B, U, F, D}, {A, E, P, L, M} }, Ctl::Arc },
        { "13 Fader Bank",        1240, 860, Arrange::Rows,     { {O, B, U}, {F, D, M}, {A, E, P, L} }, Ctl::VFader },
        { "14 Bar Graph",         1040, 740, Arrange::Rows,     { {O, B, U}, {F, D}, {A, E}, {P, L, M} }, Ctl::Bar },
        { "15 Ten Tabs",           780, 560, Arrange::Tabs,     { {O}, {B}, {U}, {F}, {D}, {A}, {E}, {P}, {L}, {M} }, Ctl::HFader },
        { "16 Sound Designer",    1220, 740, Arrange::Focus,    { {O, B}, {U, F}, {D, A}, {E, P}, {L, M} }, Ctl::Mini, Ctl::Knob },
        { "17 Performance",       1180, 700, Arrange::Focus,    { {F, L}, {O, B}, {U, D}, {A, E}, {P, M} }, Ctl::Mini, Ctl::Arc, false, false },
        { "18 Three Stacks",      1180, 780, Arrange::Columns,  { {O, B, U}, {F, D, A, E}, {P, L, M} }, Ctl::VFader },
        { "19 Sidebar",           1240, 720, Arrange::Columns,  { {O, U, M}, {F, D, A, E}, {B, P, L} }, Ctl::Knob, Ctl::Arc, true },
        { "20 Mini",               680, 440, Arrange::Rows,     { {O, B, U, F, D}, {A, E, P, L, M} }, Ctl::Mini, Ctl::Arc, false, false },
        { "21 Big Knob Pages",    1000, 680, Arrange::Tabs,     { {O, B}, {U, F}, {D, A}, {E, P}, {L, M} }, Ctl::Knob },
        { "22 Modular",           1320, 780, Arrange::Rows,     { {O, B, F, D}, {U, A, E}, {P, L, M} }, Ctl::Knob, Ctl::Arc, false, false },
        { "23 Fader Strip",       1760, 480, Arrange::Strip,    { {O, B, U, F, D, A, E, P, L, M} }, Ctl::VFader },
        { "24 Side Tabs",          900, 620, Arrange::SideTabs, { {O}, {B}, {U}, {F}, {D}, {A}, {E}, {P}, {L}, {M} }, Ctl::Arc },
        { "25 Dashboard",         1260, 760, Arrange::Focus,    { {F, D}, {O, B, U}, {A, E}, {P, L, M} }, Ctl::Bar, Ctl::Arc, true },
    };
    return l;
}

} // namespace tofalos
