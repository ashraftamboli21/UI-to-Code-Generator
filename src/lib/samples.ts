/** Programmatic sample "screenshots" so the upload flow can be tried without a file. */
function svgUrl(svg: string) {
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`
}

const wrap = (body: string) =>
  `<svg xmlns="http://www.w3.org/2000/svg" width="1440" height="900" viewBox="0 0 1440 900" font-family="Inter, system-ui, sans-serif">${body}</svg>`

export const SAMPLES = [
  {
    id: 'landing',
    label: 'Landing page',
    name: 'saas-landing.png',
    url: svgUrl(
      wrap(`<rect width="1440" height="900" fill="#ffffff"/>
<rect x="0" y="0" width="1440" height="76" fill="#ffffff"/><line x1="0" y1="76" x2="1440" y2="76" stroke="#e4e4e7"/>
<rect x="96" y="26" width="24" height="24" rx="6" fill="#7c3aed"/><text x="132" y="45" font-size="20" font-weight="600" fill="#09090b">Aurora</text>
<g fill="#52525b" font-size="15"><text x="560" y="44">Product</text><text x="660" y="44">Solutions</text><text x="770" y="44">Pricing</text><text x="860" y="44">Customers</text></g>
<rect x="1200" y="20" width="144" height="38" rx="9" fill="#7c3aed"/><text x="1229" y="44" font-size="14" font-weight="600" fill="#fff">Get started</text>
<rect x="610" y="170" width="220" height="30" rx="15" fill="#fff" stroke="#e4e4e7"/><text x="640" y="190" font-size="13" fill="#52525b">Aurora 2.0 is now live</text>
<text x="720" y="290" text-anchor="middle" font-size="64" font-weight="600" fill="#09090b" letter-spacing="-2">Product analytics your</text>
<text x="720" y="364" text-anchor="middle" font-size="64" font-weight="600" fill="#09090b" letter-spacing="-2">whole team understands</text>
<text x="720" y="430" text-anchor="middle" font-size="19" fill="#52525b">Turn raw events into clear, shareable dashboards in minutes.</text>
<rect x="560" y="480" width="170" height="50" rx="10" fill="#7c3aed"/><text x="590" y="511" font-size="15" font-weight="600" fill="#fff">Start free trial</text>
<rect x="746" y="480" width="140" height="50" rx="10" fill="#fff" stroke="#e4e4e7"/><text x="776" y="511" font-size="15" font-weight="600" fill="#09090b">Book a demo</text>
<g><rect x="96" y="620" width="400" height="220" rx="14" fill="#fff" stroke="#e4e4e7"/><rect x="124" y="648" width="40" height="40" rx="9" fill="#ede9fe"/><rect x="124" y="712" width="180" height="16" rx="4" fill="#18181b"/><rect x="124" y="742" width="320" height="10" rx="4" fill="#d4d4d8"/><rect x="124" y="762" width="260" height="10" rx="4" fill="#d4d4d8"/></g>
<g><rect x="520" y="620" width="400" height="220" rx="14" fill="#fff" stroke="#e4e4e7"/><rect x="548" y="648" width="40" height="40" rx="9" fill="#ede9fe"/><rect x="548" y="712" width="160" height="16" rx="4" fill="#18181b"/><rect x="548" y="742" width="320" height="10" rx="4" fill="#d4d4d8"/><rect x="548" y="762" width="240" height="10" rx="4" fill="#d4d4d8"/></g>
<g><rect x="944" y="620" width="400" height="220" rx="14" fill="#fff" stroke="#e4e4e7"/><rect x="972" y="648" width="40" height="40" rx="9" fill="#ede9fe"/><rect x="972" y="712" width="200" height="16" rx="4" fill="#18181b"/><rect x="972" y="742" width="320" height="10" rx="4" fill="#d4d4d8"/><rect x="972" y="762" width="280" height="10" rx="4" fill="#d4d4d8"/></g>`),
    ),
  },
  {
    id: 'dashboard',
    label: 'Dashboard',
    name: 'analytics-dashboard.png',
    url: svgUrl(
      wrap(`<rect width="1440" height="900" fill="#fafafa"/>
<rect x="0" y="0" width="260" height="900" fill="#fff"/><line x1="260" y1="0" x2="260" y2="900" stroke="#e4e4e7"/>
<rect x="28" y="30" width="26" height="26" rx="7" fill="#2563eb"/><text x="66" y="50" font-size="18" font-weight="600" fill="#09090b">Pulse</text>
<rect x="20" y="100" width="220" height="40" rx="9" fill="#dbeafe"/><text x="52" y="126" font-size="14" font-weight="600" fill="#2563eb">Overview</text>
<g fill="#52525b" font-size="14"><text x="52" y="178">Analytics</text><text x="52" y="222">Customers</text><text x="52" y="266">Billing</text><text x="52" y="310">Settings</text></g>
<text x="300" y="72" font-size="28" font-weight="600" fill="#09090b">Good morning, Maya</text><text x="300" y="100" font-size="14" fill="#52525b">Here's what's happening across your workspace today.</text>
<rect x="1240" y="46" width="140" height="42" rx="9" fill="#2563eb"/><text x="1272" y="73" font-size="14" font-weight="600" fill="#fff">New report</text>
${[0, 1, 2, 3].map((i) => `<rect x="${300 + i * 275}" y="140" width="255" height="130" rx="14" fill="#fff" stroke="#e4e4e7"/><rect x="${324 + i * 275}" y="166" width="90" height="12" rx="4" fill="#a1a1aa"/><rect x="${324 + i * 275}" y="196" width="140" height="26" rx="5" fill="#18181b"/><rect x="${324 + i * 275}" y="236" width="110" height="10" rx="4" fill="#34d399"/>`).join('')}
<rect x="300" y="300" width="1080" height="560" rx="14" fill="#fff" stroke="#e4e4e7"/><text x="326" y="340" font-size="16" font-weight="600" fill="#09090b">Recent invoices</text>
${[0, 1, 2, 3, 4, 5].map((i) => `<line x1="300" y1="${370 + i * 78}" x2="1380" y2="${370 + i * 78}" stroke="#f4f4f5"/><rect x="326" y="${392 + i * 78}" width="220" height="14" rx="4" fill="#27272a"/><rect x="326" y="${414 + i * 78}" width="150" height="10" rx="4" fill="#d4d4d8"/><rect x="1060" y="${398 + i * 78}" width="110" height="14" rx="4" fill="#27272a"/><rect x="1250" y="${394 + i * 78}" width="80" height="24" rx="12" fill="#f4f4f5"/>`).join('')}`),
    ),
  },
  {
    id: 'signin',
    label: 'Sign-in screen',
    name: 'signin-screen.png',
    url: svgUrl(
      wrap(`<rect width="1440" height="900" fill="#fafafa"/>
<rect x="540" y="170" width="360" height="560" rx="22" fill="#fff" stroke="#e4e4e7"/>
<rect x="572" y="204" width="46" height="46" rx="12" fill="#dbeafe"/><rect x="584" y="216" width="22" height="22" rx="5" fill="#2563eb"/>
<text x="572" y="300" font-size="26" font-weight="600" fill="#09090b">Welcome back</text><text x="572" y="328" font-size="14" fill="#52525b">Sign in to continue to your workspace.</text>
<text x="572" y="380" font-size="13" font-weight="500" fill="#3f3f46">Email</text><rect x="572" y="390" width="296" height="44" rx="10" fill="#fff" stroke="#d4d4d8"/>
<text x="572" y="468" font-size="13" font-weight="500" fill="#3f3f46">Password</text><rect x="572" y="478" width="296" height="44" rx="10" fill="#fff" stroke="#d4d4d8"/>
<rect x="572" y="548" width="296" height="44" rx="10" fill="#2563eb"/><text x="692" y="576" font-size="14" font-weight="600" fill="#fff">Sign in</text>
<text x="604" y="650" font-size="13" fill="#52525b">New here?</text><text x="676" y="650" font-size="13" font-weight="600" fill="#2563eb">Create an account</text>`),
    ),
  },
]
