import photo from './assets/pale-blue-dot.webp'

export function PaleBlueDot() {
  return (
    <section className="paledot" id="pale-blue-dot">
      <figure>
        <div>
          <img
            src={photo}
            width="1600"
            height="1583"
            alt="Earth as a tiny bright point in a pale streak of sunlight, with dark, empty space around it"
            loading="lazy"
          />
          <span aria-hidden="true">Earth</span>
        </div>
        <figcaption>
          The Pale Blue Dot, taken by Voyager 1 on 14 February 1990 from 6 billion km. NASA processed it again in 2020.
          <small>
            Photo: NASA/JPL-Caltech, <a href="https://photojournal.jpl.nasa.gov/catalog/PIA23645">PIA23645</a>. Free to
            use with credit under the <a href="https://www.jpl.nasa.gov/jpl-image-use-policy">JPL Image Use Policy</a>.
          </small>
        </figcaption>
      </figure>
      <div>
        <h2>The photo Carl Sagan asked for</h2>
        <p>
          Carl Sagan was an astronomer who spent much of his life explaining space to everyone else. He led the group
          that chose what went on the Golden Record, and he was on the team behind Voyager’s cameras.
        </p>
        <p>
          In 1981, with Saturn behind them, he had an idea: turn a camera around and photograph home. It would teach
          scientists very little. Earth would be a speck, and looking so close to the Sun could ruin the camera. He
          kept asking anyway.
        </p>
        <p>
          Nine years later Voyager 1 looked back. Earth took up less than one pixel, and by luck it sat in a streak of
          sunlight scattered inside the camera. About half an hour after that, the cameras were switched off for good.
        </p>
        <p>
          The speck was the whole point. Sagan hoped that seeing how small our shared home is would make people gentler
          with it, and with each other. He named a book after the picture and died in 1996.
        </p>
        <p>Voyager 1 is still flying, now more than four times as far away as when it took this.</p>
      </div>
    </section>
  )
}
