import React, { useState } from "react";
import { View, Text, Image, StyleSheet } from "react-native";

const PTN_DOMAINS: Record<string, string> = {
  "universitas indonesia": "ui.ac.id",
  "universitas gadjah mada": "ugm.ac.id",
  "institut teknologi bandung": "itb.ac.id",
  "universitas airlangga": "unair.ac.id",
  "universitas brawijaya": "ub.ac.id",
  "universitas diponegoro": "undip.ac.id",
  "institut pertanian bogor": "ipb.ac.id",
  "universitas padjadjaran": "unpad.ac.id",
  "universitas sebelas maret": "uns.ac.id",
  "universitas hasanuddin": "unhas.ac.id",
  "universitas andalas": "unand.ac.id",
  "universitas sumatera utara": "usu.ac.id",
  "universitas negeri yogyakarta": "uny.ac.id",
  "universitas negeri malang": "um.ac.id",
  "universitas negeri semarang": "unnes.ac.id",
  "universitas negeri jakarta": "unj.ac.id",
  "universitas negeri medan": "unimed.ac.id",
  "universitas negeri padang": "unp.ac.id",
  "universitas negeri makassar": "unm.ac.id",
  "universitas pendidikan indonesia": "upi.edu",
  "institut teknologi sepuluh nopember": "its.ac.id",
  "universitas lampung": "unila.ac.id",
  "universitas sriwijaya": "unsri.ac.id",
  "universitas riau": "unri.ac.id",
  "universitas tanjungpura": "untan.ac.id",
  "universitas mulawarman": "unmul.ac.id",
  "universitas sam ratulangi": "unsrat.ac.id",
  "universitas pattimura": "unpatti.ac.id",
  "universitas cenderawasih": "uncen.ac.id",
  "universitas nusa cendana": "undana.ac.id",
  "universitas mataram": "unram.ac.id",
  "universitas bengkulu": "unib.ac.id",
  "universitas jambi": "unja.ac.id",
  "universitas syiah kuala": "usk.ac.id",
  "universitas malikussaleh": "unimal.ac.id",
  "universitas jember": "unej.ac.id",
  "universitas lambung mangkurat": "ulm.ac.id",
  "universitas palangka raya": "upr.ac.id",
  "universitas halu oleo": "uho.ac.id",
  "universitas haluoleo": "uho.ac.id",
  "universitas sultan ageng tirtayasa": "untirta.ac.id",
  "universitas trunojoyo madura": "trunojoyo.ac.id",
  "universitas tidar": "untidar.ac.id",
  "universitas bangka belitung": "ubb.ac.id",
  "universitas borneo tarakan": "borneo.ac.id",
  "universitas teuku umar": "utu.ac.id",
  "universitas khairun": "unkhair.ac.id",
  "universitas papua": "unipa.ac.id",
  "universitas musamus merauke": "unmus.ac.id",
  "universitas negeri gorontalo": "ung.ac.id",
  "universitas tadulako": "untad.ac.id",
  "universitas negeri manado": "unima.ac.id",
  "universitas sulawesi tenggara": "unsultra.ac.id",
  "politeknik negeri bandung": "polban.ac.id",
  "politeknik negeri jakarta": "pnj.ac.id",
  "politeknik negeri semarang": "polines.ac.id",
  "politeknik negeri malang": "polinema.ac.id",
  "politeknik negeri ujung pandang": "poliupg.ac.id",
  "politeknik negeri medan": "polmed.ac.id",
  "politeknik elektronika negeri surabaya": "pens.ac.id",
  "politeknik negeri surabaya": "pens.ac.id",
  "politeknik negeri padang": "pnp.ac.id",
  "politeknik pertanian negeri samarinda": "politanisamarinda.ac.id",
  "institut seni indonesia yogyakarta": "isi.ac.id",
  "institut seni indonesia denpasar": "isi-dps.ac.id",
  "institut seni indonesia surakarta": "isi-ska.ac.id",
  "institut teknologi kalimantan": "itk.ac.id",
  "institut teknologi sumatera": "itera.ac.id",
  "universitas singaperbangsa karawang": "unsika.ac.id",
  "universitas siliwangi": "unsil.ac.id",
  "universitas pembangunan nasional veteran": "upnvj.ac.id",
  "universitas pembangunan nasional veteran jawa timur": "upnjatim.ac.id",
  "universitas pembangunan nasional veteran yogyakarta": "upnyk.ac.id",
  "universitas negeri surabaya": "unesa.ac.id",
  "universitas jenderal soedirman": "unsoed.ac.id",
  "universitas negeri papua": "unipa.ac.id",
  "universitas maritim raja ali haji": "umrah.ac.id",
  "universitas samudra": "unsam.ac.id",
  "universitas sulawesi barat": "unsulbar.ac.id",
  "universitas sembilanbelas november kolaka": "usn.ac.id",
  "universitas bosowa": "universitasbosowa.ac.id",
  "universitas negeri lhokseumawe": "unimal.ac.id",
  "universitas wiralodra": "unwir.ac.id",
  "sekolah tinggi meteorologi klimatologi dan geofisika": "stmkg.ac.id",
  "politeknik statistika stis": "stis.ac.id",
  "politeknik keuangan negara stan": "pknstan.ac.id",
  "sekolah tinggi akuntansi negara": "stan.ac.id",
  "sekolah tinggi ilmu statistik": "stis.ac.id",
  "institut pemerintahan dalam negeri": "ipdn.ac.id",
};

function getDomain(universitas: string): string | null {
  const key = universitas.toLowerCase().trim();
  if (PTN_DOMAINS[key]) return PTN_DOMAINS[key];
  for (const [name, domain] of Object.entries(PTN_DOMAINS)) {
    if (key.includes(name) || name.includes(key)) return domain;
  }
  const words = key.split(/\s+/);
  for (const [name, domain] of Object.entries(PTN_DOMAINS)) {
    const nameWords = name.split(/\s+/);
    const overlap = words.filter(w => w.length > 4 && nameWords.includes(w));
    if (overlap.length >= 2) return domain;
  }
  return null;
}

function getInitials(name: string): string {
  const words = name.trim().split(/\s+/);
  if (words.length === 1) return words[0].substring(0, 3).toUpperCase();
  return words
    .filter((w, i) => i === 0 || w.length > 2)
    .slice(0, 3)
    .map(w => w[0])
    .join("")
    .toUpperCase();
}

function getColorForName(name: string): string {
  const palette = [
    "#1B4965", "#2E86AB", "#4CAF82", "#7B5EA7",
    "#E07B4F", "#3D7EAA", "#C0595A", "#5B8C5A",
    "#8B6FBE", "#D4864C",
  ];
  let hash = 0;
  for (let i = 0; i < name.length; i++) {
    hash = name.charCodeAt(i) + ((hash << 5) - hash);
  }
  return palette[Math.abs(hash) % palette.length];
}

interface UnivLogoProps {
  name: string;
  size?: number;
}

export function UnivLogo({ name, size = 44 }: UnivLogoProps) {
  const [imgError, setImgError] = useState(false);
  const domain = getDomain(name);
  const logoUrl = domain
    ? `https://www.google.com/s2/favicons?domain=${domain}&sz=128`
    : null;

  const initials = getInitials(name);
  const color = getColorForName(name);

  if (logoUrl && !imgError) {
    return (
      <View style={[styles.circle, { width: size, height: size, borderRadius: size / 2, backgroundColor: "#fff", borderWidth: 1, borderColor: "#E5E7EB" }]}>
        <Image
          source={{ uri: logoUrl }}
          style={{ width: size * 0.72, height: size * 0.72 }}
          resizeMode="contain"
          onError={() => setImgError(true)}
        />
      </View>
    );
  }

  return (
    <View style={[styles.circle, { width: size, height: size, borderRadius: size / 2, backgroundColor: color }]}>
      <Text style={[styles.text, { fontSize: initials.length > 2 ? size * 0.28 : size * 0.34 }]}>
        {initials}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  circle: { alignItems: "center", justifyContent: "center" },
  text: { color: "#fff", fontFamily: "Inter_700Bold" },
});
