import React, { useState } from "react";
import { View, Text, Image, StyleSheet, ActivityIndicator } from "react-native";
import { useQuery } from "@tanstack/react-query";
import { getApiUrl } from "@/lib/query-client";
import { fetch } from "expo/fetch";

async function fetchLogoUrl(name: string): Promise<string | null> {
  const base = getApiUrl();
  const url = new URL("/api/univ-logo", base);
  url.searchParams.set("name", name);
  const res = await fetch(url.toString());
  if (!res.ok) return null;
  const json: any = await res.json();
  return json.url ?? null;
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
  const color = getColorForName(name);
  const initials = getInitials(name);

  const { data: logoUrl, isLoading } = useQuery<string | null>({
    queryKey: ["univ-logo", name],
    queryFn: () => fetchLogoUrl(name),
    staleTime: Infinity,
    retry: 1,
  });

  const showImage = !imgError && !!logoUrl;

  return (
    <View
      style={[
        styles.circle,
        {
          width: size,
          height: size,
          borderRadius: size / 2,
          backgroundColor: showImage ? "#fff" : color,
          borderWidth: showImage ? 1 : 0,
          borderColor: "#E5E7EB",
        },
      ]}
    >
      {isLoading ? (
        <ActivityIndicator size="small" color={color} />
      ) : showImage ? (
        <Image
          source={{ uri: logoUrl! }}
          style={{ width: size * 0.75, height: size * 0.75 }}
          resizeMode="contain"
          onError={() => setImgError(true)}
        />
      ) : (
        <Text style={[styles.text, { fontSize: initials.length > 2 ? size * 0.28 : size * 0.34 }]}>
          {initials}
        </Text>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  circle: { alignItems: "center", justifyContent: "center" },
  text: { color: "#fff", fontFamily: "Inter_700Bold" },
});
