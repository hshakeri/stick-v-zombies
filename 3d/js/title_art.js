// Both editions share these decorative desktop windows. They live inside the
// title so the game loop never needs to allocate or repaint menu artwork.
export const titleArt = `
<svg class="title-art sketch" viewBox="0 0 340 300" aria-hidden="true" focusable="false"
     fill="none" stroke="#101427" stroke-width="5" stroke-linecap="round" stroke-linejoin="round">
  <defs>
    <pattern id="sketch-grid" width="19" height="19" patternUnits="userSpaceOnUse">
      <path d="M19 0H0V19" stroke="#4d87b4" stroke-width="1.4"/>
    </pattern>
  </defs>
  <g transform="rotate(-8 172 154)">
    <rect x="66" y="78" width="213" height="161" rx="10" fill="#29344e" stroke="#647299" stroke-width="3"/>
    <rect x="52" y="65" width="213" height="161" rx="10" fill="#263958" stroke="#83cfff" stroke-width="4"/>
    <path d="M55 90H262V218Q262 223 254 223H62Q55 223 55 216Z" fill="url(#sketch-grid)" stroke="none"/>
    <path d="M54 89H263" stroke="#83cfff" stroke-width="3"/>
    <path d="M65 77H66" stroke="#ff7172" stroke-width="7"/>
    <path d="M78 77H79" stroke="#ffdb58" stroke-width="7"/>
    <path d="M91 77H92" stroke="#53eda1" stroke-width="7"/>
    <path d="M115 77H172" stroke="#81b7d5" stroke-width="4"/>
    <path d="M66 154C92 107 164 104 129 136S78 185 103 195S194 139 211 169S142 212 105 209"
          stroke="#fff0a1" stroke-width="4"/>
    <path d="M84 176L78 195L107 192L89 211" stroke="#ffe069" stroke-width="3"/>
  </g>
  <g class="pencil">
    <g transform="translate(117 217) rotate(37)">
      <path d="M0 0L-20 -53V-203Q-20 -215 -8 -215H8Q20 -215 20 -203V-53Z" fill="#ffdb9d" stroke-width="10"/>
      <path d="M-20 -53V-177H20V-53L10 -61L0 -53L-10 -61Z" fill="#ff9e11" stroke-width="3"/>
      <path d="M-18 -58V-178H-9V-64Z" fill="#ffe46a" stroke="none"/>
      <path d="M18 -58V-178H9V-64Z" fill="#ef5417" stroke="none"/>
      <path d="M-12 -74V-157" stroke="#fff6ad" stroke-width="3"/>
      <path d="M-20 -189V-203Q-20 -215 -8 -215H8Q20 -215 20 -203V-189Z" fill="#ff6f86" stroke-width="3"/>
      <path d="M-12 -199V-204Q-12 -208 -6 -208H5" stroke="#ffbfc5" stroke-width="3"/>
      <rect x="-21" y="-191" width="42" height="22" rx="3" fill="#c4d9ef" stroke-width="4"/>
      <path d="M-16 -182H15M-16 -176H15" stroke="#68819f" stroke-width="3"/>
      <path d="M0 0L-8 -21Q1 -26 8 -21Z" fill="#202133" stroke-width="2"/>
    </g>
  </g>
  <path d="M121 225Q149 236 236 212Q265 203 220 222L169 243L301 218" stroke="#ff9027" stroke-width="7"/>
  <path d="M184 255L266 236" stroke="#ffcc47" stroke-width="3"/>
  <path d="M76 235L59 252M92 247L87 264M64 216L39 220" stroke="#fff2ab" stroke-width="5"/>
  <path d="M107 15L111 33L127 37L111 41L107 58L103 41L87 37L103 33Z" fill="#ffda58" stroke="none"/>
  <path d="M291 118V138M281 128H301M27 123L15 113M26 148L9 151" stroke="#78c5ff" stroke-width="4"/>
  <path d="M260 248L271 291L280 279L292 291L300 284L288 271L304 268Z" fill="#f9fbff" stroke-width="4"/>
</svg>
<svg class="title-art inbox" viewBox="0 0 340 300" aria-hidden="true" focusable="false"
     fill="none" stroke="#101427" stroke-width="5" stroke-linecap="round" stroke-linejoin="round">
  <g transform="rotate(8 170 160)">
    <rect x="66" y="87" width="213" height="160" rx="10" fill="#263149" stroke="#596988" stroke-width="3"/>
    <rect x="80" y="74" width="213" height="160" rx="10" fill="#1b3945" stroke="#66e2c1" stroke-width="4"/>
    <path d="M82 98H291" stroke="#66e2c1" stroke-width="3"/>
    <path d="M253 86H254M266 86H267M279 86H280" stroke="#7ae6d3" stroke-width="6"/>
    <path d="M94 113L103 120L94 127M110 128H129M259 151H279M257 162H270M95 208H140" stroke="#549997" stroke-width="4"/>
    <path d="M167 229L168 207L191 172L183 142M184 176L229 173L238 205M189 175L142 165L100 180"
          stroke-width="20"/>
    <path d="M167 229L168 207L191 172L183 142M184 176L229 173L238 205M189 175L142 165L100 180"
          stroke="#69d569" stroke-width="11"/>
    <path d="M186 169L200 177L188 186L172 225L155 228L153 211L180 181Z" fill="#ff685b" stroke-width="4"/>
    <path d="M169 202L178 205" stroke="#ffb5a2" stroke-width="3"/>
    <g class="head">
      <path d="M125 119C121 90 142 59 177 59Q196 58 207 69L200 81L219 77C246 106 224 163 187 167Q132 175 125 119Z"
            fill="#6ddd66" stroke-width="7"/>
      <path d="M131 123C148 150 201 158 223 110C221 168 145 190 131 123Z" stroke="none" fill="#369653"/>
      <path d="M137 99Q146 77 166 74" stroke="#bafb8c" stroke-width="6"/>
      <path d="M188 84L204 99M189 92L196 85M197 99L203 92" stroke-width="3"/>
      <g class="eyes">
        <circle cx="146" cy="117" r="9" fill="#ff5860"/>
        <circle cx="178" cy="116" r="13" fill="#ff5860"/>
        <path d="M143 115H144M173 114H175" stroke="#ffeda1" stroke-width="5"/>
      </g>
      <path d="M150 144Q160 133 178 139L176 150Q163 147 150 149Z" fill="#14202b" stroke-width="3"/>
      <path d="M154 140L155 148L161 146L160 138M168 138V145H174L175 139" fill="#fffadc" stroke="none"/>
    </g>
    <path d="M101 181L61 192L44 182M237 204L209 244L185 246" stroke-width="21"/>
    <path d="M101 181L61 192L44 182M237 204L209 244L185 246" stroke="#72de68" stroke-width="11"/>
  </g>
  <path d="M88 150L68 140M84 163L52 165M89 175L77 183" stroke="#feec81" stroke-width="4"/>
  <path d="M110 44L97 26M131 36L128 16M145 41L158 23" stroke="#a9f192" stroke-width="5"/>
  <path d="M285 37V51M278 44H292M279 251V268M271 259H288" stroke="#57c7e8" stroke-width="4"/>
  <path d="M80 244L98 243L98 255H116V263H90V252H80ZM296 152H321V159H296ZM303 167H312V176H303Z"
        fill="#6addaf" stroke="none"/>
</svg>`;
