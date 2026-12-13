const duckPicture = `<svg class="art" viewBox="0 0 332 152" role="img" aria-label="月光下的鸭形提灯" preserveAspectRatio="xMidYMid slice">
<defs><linearGradient id="evening" x2="0" y2="1"><stop stop-color="#274c68"/><stop offset="1" stop-color="#bba6ab"/></linearGradient><linearGradient id="sea" x2=".2" y2=".8"><stop stop-color="#337888"/><stop offset="1" stop-color="#184e67"/></linearGradient><radialGradient id="lit"><stop stop-color="#ffe389" stop-opacity=".86"/><stop offset="1" stop-color="#ffdf74" stop-opacity="0"/></radialGradient></defs>
<rect width="332" height="152" fill="url(#evening)"/><circle cx="264" cy="38" r="35" fill="url(#lit)"/><circle cx="264" cy="38" r="19" fill="#fff1ba"/>
<path fill="#3b5f67" d="M0 42Q20 36 54 63Q72 52 112 78H0M199 76L236 53L267 66L300 44L332 51V83Z"/>
<path fill="#174652" d="M0 58L29 50L58 68L98 64L143 86H0M241 78Q289 63 332 65V86H232"/>
<path fill="#f7edc7" d="M46 68L50 27H61L66 68Z"/><path fill="#d35737" d="M47 51H64L65 59H46M49 33H62L63 41H48Z"/><path fill="#ffc46c" d="M50 15H61V26H50Z"/><path fill="#253749" d="M45 16L55 8L66 16ZM46 25H66V29H46Z"/>
<path fill="#fbd57d" opacity=".36" d="M61 19L154 4V36L61 23Z"/>
<path d="M0 75H332V152H0Z" fill="url(#sea)"/>
<g stroke="#f7eec5" stroke-linecap="round" stroke-width="2" fill="none" opacity=".63"><path d="M253 81h21m-29 5h37m-20 5h16m-21 12h16m-11 15h10m-218 -35h13m-24 5h33m-51 11h18m238 41h30"/><path d="M92 16v6m-3-3h6m115 11v6m-3-3h6m90-13v5m-2-2h4m-160-11v3m86 1v2m-102 14v2M20 24v2"/></g>
<ellipse cx="164" cy="119" rx="92" ry="43" fill="url(#lit)"/>
<g class="bob">
<ellipse cx="163" cy="110" rx="54" ry="9" fill="#783a20"/><rect x="113" y="100" width="100" height="11" rx="4" fill="#b36b30"/>
<circle cx="184" cy="24" r="15" stroke="#eca347" stroke-width="5" fill="none"/>
<path d="M123 103 Q99 94 102 62 Q113 74 153 67 C144 15 207 10 212 53 Q215 67 205 78 Q224 92 200 103Z" fill="#ffca40" stroke="#ca8033" stroke-width="3"/>
<circle cx="193" cy="47" r="4.3" fill="#3a3224"/><path fill="#e87322" d="M208 52Q234 50 225 60Q218 65 207 62Z"/>
<path d="M130 99Q150 65 200 77L205 99Z" fill="#fffaab"/>
<path d="M161 99Q160 89 166 80M186 99L185 77" fill="none" stroke="#e29e38" stroke-width="3"/>
<path d="M121 82Q131 69 155 81Q148 98 121 82Z" fill="#ffec8a" stroke="#eba436" stroke-width="2"/>
<path d="M170 23H195" stroke="#96592e" stroke-width="5" stroke-linecap="round"/>
</g><path d="M85 112Q114 109 148 115T206 114M120 125H174M82 120H103M204 125H228M213 131H222M219 138H226" stroke="#bce5df" stroke-width="2.6" fill="none" stroke-linecap="round"/>
<path d="M0 110L69 116L118 152H0M332 113L292 121L271 152H332" fill="#734c3f"/>
<path d="M0 117L76 123M0 130L93 136M294 129L332 121M283 142L332 133" stroke="#b67b51" stroke-width="8"/>
<path d="M27 124V87M302 132V97" stroke="#674538" stroke-width="14"/><path d="M19 90H35M294 99H310" stroke="#dfb481" stroke-width="6"/>
</svg>`;
function itemArt(item) {
    if (item.kind === 'duck') {
        return duckPicture;
    }
    const color = IslandItems.colors[item.color];
    const pictures = {
        seed:
            '<path d="M0 42V-40" stroke="#ffe090" stroke-width="4"/>' +
            [0, 1, 2, 3]
                .map(
                    (row) =>
                        `<ellipse cx="-10" cy="${row * 13 - 32}" rx="8" ry="15" transform="rotate(-36 -10 ${row * 13 - 32})"/><ellipse cx="10" cy="${row * 13 - 32}" rx="8" ry="15" transform="rotate(36 10 ${row * 13 - 32})"/>`,
                )
                .join(''),
        shed: '<path d="M-52 30V-7L0-35L52-7V30Z" fill="#bfe0d4" stroke="#fffbdf" stroke-width="4"/><path d="M-63-6L0-46L63-6V4L0-30L-63 4Z"/><rect y="1" width="26" height="30" x="-13"/>',
        hen: '<ellipse cy="7" rx="44" ry="33"/><circle cy="-20" cx="26" r="23"/><path d="M42-24L63-16L43-12" fill="#f69141"/><circle cx="33" cy="-25" r="4" fill="#243a41"/><circle cx="25" cy="-45" r="8" fill="#d84d33"/>',
        float: '<rect x="-26" y="-27" width="52" height="60" rx="8" fill="#fff691" stroke="currentColor" stroke-width="5"/><path d="M-42-21L0-53L42-21Z"/><rect x="-36" y="28" width="72" height="10" rx="3"/>',
    };
    return `<svg class="art" viewBox="0 0 332 136"><rect width="332" height="136" fill="#2b5763"/><circle cx="166" cy="65" r="56" fill="#42767a"/><g fill="${color}" color="${color}" transform="translate(166 73)">${pictures[item.kind]}</g></svg>`;
}
