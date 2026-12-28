/** A changing number whose digits keep their place, so the line does not shake. */
export function Digits({ children }: { children: string }) {
  return (
    <span className="digits">
      <span className="sr">{children}</span>
      <span aria-hidden="true">
        {[...children].map((c, i) => (
          <span key={children.length - i} className={/\d/.test(c) ? 'd' : undefined}>
            {c}
          </span>
        ))}
      </span>
    </span>
  )
}

/** A whole number written the way the record cover writes them: an upright stroke is 1, a dash is 0. */
export function CoverBinary({ value }: { value: number }) {
  const bits = Math.floor(value).toString(2)
  return (
    <span className="binary" role="img" aria-label="The same distance in the binary marks of the record cover">
      {[...bits].map((b, i) => (
        <i key={bits.length - i} className={b === '1' ? 'one' : 'zero'} />
      ))}
    </span>
  )
}
