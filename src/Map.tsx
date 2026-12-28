interface Point {
  along: number
  above: number
}

interface Props {
  /** Everything here is in AU. */
  voyager1: Point
  voyager2: Point
  neptune: Point
  paths: { voyager1: Point[]; voyager2: Point[] }
  lightDay: number
}

const ARC = (40 * Math.PI) / 180
const line = (points: Point[]) => points.map((p) => `${p.along.toFixed(2)},${(-p.above).toFixed(2)}`).join(' ')

export function Map({ voyager1, voyager2, neptune, paths, lightDay }: Props) {
  const arcX = lightDay * Math.cos(ARC)
  const arcY = lightDay * Math.sin(ARC)
  return (
    <svg className="map" viewBox="-12 -116 192 232" role="img" aria-labelledby="map-title">
      <title id="map-title">
        The solar system from the side, to scale. Voyager 1 has climbed far above the plane of the planets and Voyager 2
        far below it.
      </title>

      <path className="arc" d={`M ${arcX} ${-arcY} A ${lightDay} ${lightDay} 0 0 1 ${arcX} ${arcY}`} />
      <text className="label" x={lightDay - 3} y="1.2" textAnchor="end">
        One light-day from Earth
      </text>

      <line className="plane" x1="0" y1="0" x2={neptune.along} y2={-neptune.above} />
      <circle className="planet" cx={neptune.along} cy={-neptune.above} r="0.9" />
      <text className="label" x={neptune.along + 3} y={-neptune.above + 1.2}>
        Neptune
      </text>

      <polyline className="track one" points={line([...paths.voyager1, voyager1])} />
      <polyline className="track two" points={line([...paths.voyager2, voyager2])} />

      <circle className="sun" r="1.5" />
      <text className="label" x="-2" y="8" textAnchor="middle">
        Sun
      </text>

      {[
        { at: voyager1, name: 'Voyager 1', cls: 'one' },
        { at: voyager2, name: 'Voyager 2', cls: 'two' },
      ].map(({ at, name, cls }) => (
        <g key={name} className={`craft ${cls}`} transform={`translate(${at.along} ${-at.above})`}>
          <circle className="ping" r="1.5" />
          <circle r="1.5" />
          <text className="label name" x="-5" y="1.6" textAnchor="end">
            {name}
          </text>
        </g>
      ))}
    </svg>
  )
}
