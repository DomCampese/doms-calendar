import { PosterArt, POSTERS, usePageGround } from './posters'
import { usePageView } from './track'
import './kinds.css'
import './About.css'

const CALENDAR_URL = import.meta.env.BASE_URL

export function About({ month }: { month: number }) {
  const { ground, text } = POSTERS[month - 1]
  usePageGround(ground)
  usePageView('about')
  return (
    <main class="about">
      <header style={{ '--ground': ground, '--ground-text': text }}>
        <div class="intro">
          <h1>Make plans with Dom</h1>
          <p>This calendar shows what Dom has coming up, when, and with whom. Look for a free day, then suggest something.</p>
          <a class="button primary" href={CALENDAR_URL}>Log in</a>
          <p>Use the password Dom gave you, or ask for it.</p>
        </div>
        <PosterArt month={month} />
      </header>

      <div class="about-text">
        <section>
          <h2>Why it exists</h2>
          <p>
            Mainly so Dom can get better at planning. Plans made across a dozen group chats are easy to lose track of,
            and sometimes two of them land on the same night.
          </p>
          <p>
            With everything in one place, Dom sees a clash while there's still time to move something, and you can
            check a date before you ask.
          </p>
        </section>

        <section>
          <h2>How to use it</h2>
          <ol>
            <li>
              <h3>Log in</h3>
              <p>Enter the password from Dom. There's no account to make. Your browser stays logged in.</p>
            </li>
            <li>
              <h3>Check the date</h3>
              <p>Tap a plan for the details. How it's drawn tells you how firm it is:</p>
              <ul class="samples">
                <li><span class="bar kind-out">Trivia night</span>It's happening.</li>
                <li><span class="bar kind-out tentative">Trivia night</span>It's tentative, so it might not happen.</li>
                <li><span class="bar kind-busy">Busy</span>Dom is taken. The details are private.</li>
              </ul>
            </li>
            <li>
              <h3>Suggest a plan</h3>
              <p>Choose "Suggest a plan" and fill in your name, the plan and the date. If it overlaps something, you'll see that before you send it.</p>
              <p>Choose "Make private" and only Dom sees the details. Everyone else sees "Busy" and when it is.</p>
            </li>
            <li>
              <h3>Wait for a yes</h3>
              <p>Plans are generally accepted first come, first served, so suggest yours early.</p>
              <p>Dom gets an email. Once it's approved, your plan shows up on the calendar with your name. Leave your email address with the plan and you'll get an email when Dom accepts or declines it.</p>
            </li>
          </ol>
        </section>

        <section>
          <h2>Before you pass it on</h2>
          <p>Anyone can read this page, so share it freely. The password opens Dom's actual plans, so let Dom hand that out.</p>
          <a class="button primary" href={CALENDAR_URL}>Log in and look around</a>
        </section>
      </div>
    </main>
  )
}
