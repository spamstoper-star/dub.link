"use client";

import { fetcher } from "@dub/utils";
import { Mercator } from "@visx/geo";
import { memo, useEffect, useMemo, useRef, useState } from "react";
import useSWR from "swr";
import type { QrfxCityPoint } from "../layout/qrfx-route";
import { useScanMapCamera } from "./use-scan-map-camera";

type Coordinates = [number, number];
type LabelPoint = [name: string, lon: number, lat: number];
type LandLayer = "land" | "urban" | "lake";
type LineLayer = "country" | "admin" | "river";
type MapFeature = {
  type: "Feature";
  properties: { kind: LandLayer | LineLayer };
  geometry:
    | { type: "MultiPolygon"; coordinates: Coordinates[][][] }
    | { type: "MultiLineString"; coordinates: Coordinates[][] };
};

type Basemap = {
  layers: MapFeature[];
  countries: Array<[...LabelPoint, number]>;
  cities: LabelPoint[];
};

type Box = { x: number; y: number; width: number; height: number };
type Label = Box & { lines: string[] };
type Mark = { city: QrfxCityPoint; x: number; y: number; radius: number };

const countryFont = 10;
const cityFont = 11;
const scanFont = 12;
const fontFamily = "system-ui, sans-serif";
const layerStyle = {
  land: { fill: "#f4f2ed" },
  urban: { fill: "#e9e5dc" },
  lake: { fill: "#dceef4", stroke: "#bddce5", strokeWidth: 0.55 },
  river: { fill: "none", stroke: "#afced9", strokeWidth: 0.7 },
  admin: {
    fill: "none",
    stroke: "#c3c0b8",
    strokeWidth: 0.65,
    strokeDasharray: "2 2",
  },
  country: { fill: "none", stroke: "#9a9a8d", strokeWidth: 0.85 },
};

function longitudeRange(points: Coordinates[]) {
  const longitudes = points
    .map(([lon]) => (lon + 360) % 360)
    .sort((a, b) => a - b);
  let seam = 0;
  let gap = -1;
  for (const [i, lon] of longitudes.entries()) {
    const next = longitudes[i + 1] ?? longitudes[0] + 360;
    if (next - lon > gap) {
      gap = next - lon;
      seam = next;
    }
  }
  const span = 360 - gap;
  return { center: ((seam + span / 2 + 180) % 360) - 180, span };
}

function latitude(lat: number) {
  return Math.max(-85, Math.min(85, lat));
}

function frame(points: Coordinates[]) {
  const { center } = longitudeRange(points);
  const lats = points.map(([, lat]) => lat);
  const middle = (Math.min(...lats) + Math.max(...lats)) / 2;
  const limited = Math.max(-83.3, Math.min(83.3, middle));

  // Set a useful regional limit for one city or several nearby cities.
  // Include every recorded point in the geographic fit.
  const coordinates: Coordinates[] = [
    ...points,
    [center - 1.6, limited - 1.7],
    [center + 1.6, limited + 1.7],
  ];
  return {
    rotation: [-center, 0] as Coordinates,
    geometry: {
      type: "Feature" as const,
      properties: {},
      geometry: { type: "MultiPoint" as const, coordinates },
    },
  };
}

function intersects(a: Box, b: Box) {
  return (
    a.x < b.x + b.width + 3 &&
    a.x + a.width + 3 > b.x &&
    a.y < b.y + b.height + 2 &&
    a.y + a.height + 2 > b.y
  );
}

function wrap(text: string, measure: (text: string) => number, width: number) {
  const lines: string[] = [];
  let line = "";
  for (const word of text.split(/\s+/)) {
    const next = line ? line + " " + word : word;
    if (line && measure(next) > width) {
      lines.push(line);
      line = word;
    } else {
      line = next;
    }
  }
  if (line) lines.push(line);
  return lines;
}

function placeScanLabels(
  marks: Mark[],
  width: number,
  height: number,
  measure: (text: string) => number,
) {
  const markers = marks.map(({ x, y, radius }) => ({
    x: x - radius - 1,
    y: y - radius - 1,
    width: 2 * radius + 2,
    height: 2 * radius + 2,
  }));
  const placed: Array<Label | null> = [];
  for (const { city, x, y, radius } of marks) {
    const maxWidth = Math.min(width - 16, 190);
    const lines = wrap(city.name, measure, maxWidth);
    const w = Math.min(maxWidth, Math.max(...lines.map(measure)));
    const h = lines.length * 15;
    const delta = radius + 6;
    const clampedLeft = Math.max(6, Math.min(x - w / 2, width - w - 6));
    const horizontal = [x + delta, x - delta - w, clampedLeft];
    const vertical = [y - h / 2, y + delta, y - delta - h];
    const candidates = vertical.flatMap((top) =>
      horizontal.map((left) => ({
        x: left,
        y: top,
        width: w,
        height: h,
        lines,
      })),
    );
    const label = candidates.find(
      (box) =>
        box.x >= 6 &&
        box.y >= 5 &&
        box.x + box.width <= width - 6 &&
        box.y + box.height <= height - 5 &&
        !markers.some((other) => intersects(box, other)) &&
        !placed.some((other) => other && intersects(box, other)),
    );
    placed.push(label ?? null);
  }
  return placed;
}

function onMap(box: Box, width: number, height: number) {
  return (
    box.x >= 7 &&
    box.y >= 5 &&
    box.x + box.width <= width - 7 &&
    box.y + box.height <= height - 5
  );
}

function fitMap(coordinates: Coordinates[], width: number, height: number) {
  const view = frame(coordinates);
  const inset = Math.min(42, width * 0.16);
  const fitExtent: [[Coordinates, Coordinates], typeof view.geometry] = [
    [
      [inset, 24],
      [width - inset, height - 24],
    ],
    view.geometry,
  ];
  return { rotate: view.rotation, fitExtent };
}

const MapShapes = memo(function MapShapes({
  basemap,
  fitted,
  regional,
}: {
  basemap: Basemap;
  fitted: ReturnType<typeof fitMap>;
  regional: boolean;
}) {
  return (
    <Mercator data={[]} {...fitted}>
      {({ path }) =>
        basemap.layers.map((feature) => {
          const { kind } = feature.properties;
          if (
            !regional &&
            (kind === "urban" || kind === "admin" || kind === "river")
          )
            return null;
          const outline = path(feature);
          return outline ? (
            <path
              key={kind}
              d={outline}
              {...layerStyle[kind]}
              vectorEffect="non-scaling-stroke"
              data-map-layer={kind}
            />
          ) : null;
        })
      }
    </Mercator>
  );
});

const mapButton = {
  width: 32,
  height: 32,
  border: "1px solid #dedbd3",
  borderRadius: 5,
  background: "#fff",
  color: "#222",
  font: "600 16px system-ui",
  cursor: "pointer",
};

export function ScanMapDrawing({
  basemap,
  cities,
  width,
  height,
}: {
  basemap: Basemap;
  cities: QrfxCityPoint[];
  width: number;
  height: number;
}) {
  const { viewport, camera, zoom, reset, handlers } = useScanMapCamera(
    width,
    height,
  );
  const coordinates = useMemo(
    () => cities.map(({ lon, lat }): Coordinates => [lon, latitude(lat)]),
    [cities],
  );
  const fitted = useMemo(
    () => fitMap(coordinates, width, height),
    [coordinates, width, height],
  );
  const { data: detail } = useSWR<Basemap>(
    !basemap.cities.length && camera.scale >= 2
      ? "/qrfreaks-scan-basemap-50m.json"
      : null,
    fetcher,
  );
  const activeMap = detail ?? basemap;
  const measureContext = useMemo(
    () => document.createElement("canvas").getContext("2d"),
    [],
  );

  function measure(text: string, fontSize: number, weight: number) {
    if (!measureContext) return text.length * fontSize * 0.65;
    measureContext.font = weight + " " + fontSize + "px " + fontFamily;
    return measureContext.measureText(text).width;
  }

  return (
    <>
      <div
        ref={viewport}
        tabIndex={0}
        aria-label="Interactive map"
        role="region"
        style={{
          position: "absolute",
          inset: 0,
          touchAction: "none",
          cursor: "grab",
          userSelect: "none",
        }}
        {...handlers}
      >
        <svg
          role="img"
          aria-label="Map of cities with recorded visits"
          viewBox={[0, 0, width, height].join(" ")}
          style={{
            position: "absolute",
            inset: 0,
            width: "100%",
            height: "100%",
            background: "#dceef4",
          }}
          fontFamily={fontFamily}
        >
          <Mercator data={[]} {...fitted}>
            {({ projection }) => {
              function project(point: Coordinates) {
                const projected = projection(point);
                if (!projected) return null;
                return [
                  projected[0] * camera.scale + camera.x,
                  projected[1] * camera.scale + camera.y,
                ];
              }
              const maxVisits = Math.max(
                1,
                ...cities.map((city) => city.value),
              );
              const marks = cities.map((city, index): Mark => {
                const [x, y] = project(coordinates[index]) ?? [0, 0];
                return {
                  city,
                  x,
                  y,
                  radius: 4 + 3.5 * Math.sqrt(city.value / maxVisits),
                };
              });
              const labels = placeScanLabels(marks, width, height, (text) =>
                measure(text, scanFont, 650),
              );
              const occupied: Box[] = [
                ...labels.filter((label): label is Label => label !== null),
                ...marks.map(({ x, y, radius }) => ({
                  x: x - radius,
                  y: y - radius,
                  width: 2 * radius,
                  height: 2 * radius,
                })),
              ];
              const regional = projection.scale() * camera.scale >= 180;
              const countryLimit = regional ? 6 : 4;
              const basemapLabels = [
                ...activeMap.countries.map(
                  ([name, lon, lat]): [LabelPoint, boolean] => [
                    [name, lon, lat],
                    true,
                  ],
                ),
                ...(regional
                  ? activeMap.cities.map((city): [LabelPoint, boolean] => [
                      city,
                      false,
                    ])
                  : []),
              ];
              let countryCount = 0;
              let cityCount = 0;
              return (
                <>
                  <g
                    transform={[
                      "translate(",
                      camera.x,
                      ",",
                      camera.y,
                      ") scale(",
                      camera.scale,
                      ")",
                    ].join("")}
                  >
                    <MapShapes
                      basemap={activeMap}
                      fitted={fitted}
                      regional={regional}
                    />
                  </g>
                  <g aria-hidden="true">
                    {basemapLabels.map(([[name, lon, lat], country]) => {
                      if (
                        country ? countryCount >= countryLimit : cityCount >= 7
                      )
                        return null;
                      const projected = project([lon, lat]);
                      if (!projected) return null;
                      const size = country ? countryFont : cityFont;
                      const weight = country ? 650 : 500;
                      const label = country
                        ? (name === "United States of America"
                            ? "United States"
                            : name
                          ).toLocaleUpperCase("en-US")
                        : name;
                      const labelWidth = measure(label, size, weight);
                      const [x, y] = projected;
                      const box = {
                        x: x - labelWidth / 2,
                        y: y - size,
                        width: labelWidth,
                        height: size + 3,
                      };
                      if (
                        !onMap(box, width, height) ||
                        occupied.some((other) => intersects(box, other))
                      )
                        return null;
                      occupied.push(box);
                      if (country) countryCount++;
                      else cityCount++;
                      return (
                        <text
                          key={name + lon}
                          x={x}
                          y={y}
                          textAnchor="middle"
                          fontSize={size}
                          fontWeight={weight}
                          stroke="#f5f3ee"
                          strokeWidth="2.5"
                          paintOrder="stroke"
                          fill={country ? "#596052" : "#515e66"}
                          data-map-label={country ? "country" : "city"}
                        >
                          {label}
                        </text>
                      );
                    })}
                  </g>
                  {marks.map(({ city, x, y, radius }, index) => {
                    const label = labels[index];
                    if (
                      x < -radius ||
                      x > width + radius ||
                      y < -radius ||
                      y > height + radius
                    )
                      return null;
                    return (
                      <g
                        key={city.name + city.lon + "/" + city.lat}
                        data-map-city={city.name}
                      >
                        <title>{city.name}</title>
                        <circle
                          cx={x}
                          cy={y}
                          r={radius + 3}
                          fill="#ff4a03"
                          opacity="0.20"
                        />
                        <circle
                          cx={x}
                          cy={y}
                          r={radius}
                          fill="#ff4a03"
                          stroke="white"
                          strokeWidth="1.1"
                        />
                        {label && (
                          <text
                            aria-hidden="true"
                            fontSize={scanFont}
                            fontWeight={650}
                            fill="#231f1a"
                            stroke="white"
                            strokeWidth="3.5"
                            strokeLinejoin="round"
                            paintOrder="stroke"
                          >
                            {label.lines.map((line, i) => (
                              <tspan
                                key={i}
                                x={label.x}
                                y={label.y + 12 + i * 15}
                                textLength={
                                  measure(line, scanFont, 650) > label.width
                                    ? label.width
                                    : undefined
                                }
                                lengthAdjust="spacingAndGlyphs"
                              >
                                {line}
                              </tspan>
                            ))}
                          </text>
                        )}
                      </g>
                    );
                  })}
                </>
              );
            }}
          </Mercator>
        </svg>
      </div>
      <div
        style={{
          position: "absolute",
          top: "calc(100% + 3px)",
          left: 0,
          display: "flex",
          gap: 4,
        }}
      >
        <button
          type="button"
          aria-label="Zoom in"
          style={mapButton}
          onClick={() => zoom(1.3)}
        >
          +
        </button>
        <button
          type="button"
          aria-label="Zoom out"
          style={mapButton}
          onClick={() => zoom(1 / 1.3)}
        >
          −
        </button>
        <button
          type="button"
          aria-label="Reset map view"
          style={mapButton}
          onClick={reset}
        >
          ↺
        </button>
      </div>
    </>
  );
}

export function QrfreaksScanMap({
  cities,
  error,
}: {
  cities?: QrfxCityPoint[];
  error?: unknown;
}) {
  const container = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState({ width: 0, height: 0 });
  const validCities = useMemo(
    () =>
      cities?.filter(
        (city) =>
          Number.isFinite(city.lon) &&
          Number.isFinite(city.lat) &&
          Math.abs(city.lon) <= 180 &&
          Math.abs(city.lat) <= 90,
      ),
    [cities],
  );
  const coordinates = validCities?.map(
    ({ lon, lat }): Coordinates => [lon, latitude(lat)],
  );
  const lats = coordinates?.map(([, lat]) => lat);
  const regional =
    coordinates?.length &&
    lats &&
    longitudeRange(coordinates).span <= 50 &&
    Math.max(...lats) - Math.min(...lats) <= 30;
  const { data: basemap, error: basemapError } = useSWR<Basemap>(
    coordinates?.length
      ? "/qrfreaks-scan-basemap-" + (regional ? "50m" : "110m") + ".json"
      : null,
    fetcher,
  );

  useEffect(() => {
    const element = container.current;
    if (!element) return;
    const observer = new ResizeObserver(([entry]) => {
      if (!entry) return;
      const width = Math.round(entry.contentRect.width);
      const height = Math.round(entry.contentRect.height);
      setSize((previous) =>
        previous.width === width && previous.height === height
          ? previous
          : { width, height },
      );
    });
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  const canDraw =
    basemap && validCities?.length && size.width > 60 && size.height > 60;
  const status =
    error || basemapError
      ? "Couldn't load the map."
      : validCities && !validCities.length
        ? "No locations for this period."
        : "Loading map…";

  return (
    <div
      style={{
        position: "relative",
        minHeight: "clamp(220px, calc(32vw + 20px), 284px)",
        flex: 1,
        overflow: "hidden",
        borderRadius: 8,
      }}
    >
      <div ref={container} style={{ position: "absolute", inset: "0 0 36px" }}>
        {canDraw ? (
          <ScanMapDrawing basemap={basemap} cities={validCities} {...size} />
        ) : (
          <p
            role="status"
            style={{
              position: "absolute",
              inset: 0,
              display: "grid",
              placeItems: "center",
              color: "#525252",
              fontSize: 13,
            }}
          >
            {status}
          </p>
        )}
      </div>
      {canDraw ? (
        <span
          style={{
            position: "absolute",
            bottom: 0,
            right: 0,
            fontSize: 10,
            color: "#525252",
          }}
        >
          Natural Earth · IANA
        </span>
      ) : null}
    </div>
  );
}
