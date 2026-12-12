<template>
  <div class="page">
    <header class="site-header">
      <a class="wordmark" href="#main" aria-label="Between Takes, zum Inhalt">
        <span class="wordmark-symbol" aria-hidden="true">bt<span>.</span></span>
        <span>between takes</span>
      </a>
      <span class="header-label">Ein Raum zum Erkunden</span>
    </header>

    <main id="main" class="main">
      <div class="intro">
        <p class="eyebrow"><span class="dot"></span> DEIN ÜBERAUM</p>
        <p class="intro-note">Ein Gedanke nach dem anderen.</p>
      </div>

      <article class="practice-card" aria-labelledby="card-title">
        <div class="card-top">
          <div>
            <p class="eyebrow card-label">ÜBEKARTE <span>/</span> PROTOTYP</p>
            <h1 id="card-title">Titel der Übung</h1>
            <p class="subtitle">Platzhalter für eine fachlich geprüfte Übung.</p>
          </div>
          <span class="status">Platzhalter</span>
        </div>

        <div class="card-body">
          <section class="goal" aria-labelledby="goal-title">
            <p class="section-number">01 <span>/</span> AUSRICHTUNG</p>
            <h2 id="goal-title">Übeziel</h2>
            <p>Hier steht das Übeziel.</p>
          </section>

          <section class="instructions" aria-labelledby="instructions-title">
            <p class="section-number">02 <span>/</span> VORBEREITUNG</p>
            <h2 id="instructions-title">Anweisungen</h2>
            <ol>
              <li><span>01</span> <p>Hier steht die erste Anweisung.</p></li>
              <li><span>02</span> <p>Hier steht die zweite Anweisung.</p></li>
              <li><span>03</span> <p>Hier steht die dritte Anweisung.</p></li>
            </ol>
          </section>

          <section class="example" aria-labelledby="example-title">
            <div class="example-heading">
              <div>
                <p class="section-number">03 <span>/</span> ANSCHAUUNG</p>
                <h2 id="example-title">Beispiel</h2>
              </div>
              <span class="example-tag">PLATZHALTER</span>
            </div>
            <div class="example-content">
              <span class="example-mark" aria-hidden="true">···</span>
              <p>Hier wird ein fachlich geprüftes Beispiel stehen.</p>
            </div>
          </section>

          <section class="improvisation" aria-labelledby="improvisation-title">
            <div>
              <p class="section-number">04 <span>/</span> WEITERSPIELEN</p>
              <h2 id="improvisation-title">Freie Improvisation</h2>
              <p>Hier steht die Aufgabe für die freie Improvisation.</p>
            </div>
            <span class="improv-symbol" aria-hidden="true">↗</span>
          </section>
        </div>
      </article>

      <footer class="page-footer">
        <p>BETWEEN TAKES <span>·</span> PROTOTYP</p>
        <p>Inhalte folgen nach fachlicher Prüfung.</p>
      </footer>
    </main>
  </div>
</template>
