import styles from "./page.module.css";

const highlights = [
  "Hello World demo for the client frontend",
  "Ready for GitHub Actions build and Docker Hub publish",
  "No backend dependency required for the first push",
];

export default function Home() {
  return (
    <main className={styles.main}>
      <div className={styles.container}>
        <header className={styles.header}>
          <h1 className={styles.title}>TMS Client</h1>
          <p className={styles.subtitle}>Hello World demo for tms-client #### </p>
        </header>

        <section className={styles.infoSection}>
          <h2>Demo Status</h2>
          <div className={styles.infoBox}>
            {highlights.map((item) => (
              <div className={styles.infoItem} key={item}>
                {item}
              </div>
            ))}
          </div>
        </section>

        <footer className={styles.footer}>
          <p>Build this image with GitHub Actions and publish it to Docker Hub.</p>
        </footer>
      </div>
    </main>
  );
}
