import Link from "next/link";
import { posts } from "@/lib/blog-posts";
import Navbar from "@/components/layout/Navbar";
import Hero from "@/components/sections/Hero";
import Services from "@/components/sections/Services";
import Integrations from "@/components/sections/Integrations";
import Demo from "@/components/sections/Demo";
import WhyUs from "@/components/sections/WhyUs";
import Testimonials from "@/components/sections/Testimonials";
import Contact from "@/components/sections/Contact";
import Footer from "@/components/sections/Footer";
import ClientOnlyComponents from "@/components/ClientOnlyComponents";
import { AboutProvider } from "@/components/layout/AboutContext";

export default function HomePage() {
  return (
    <AboutProvider>
      <ClientOnlyComponents />
      <Navbar />
      <main id="main-content">
        <Hero />
        <Services />
        <Integrations />
        <Demo />
        <WhyUs />
        <Testimonials />
        <section id="articles" aria-labelledby="latest-articles" className="mx-auto max-w-7xl scroll-mt-24 px-4 py-16 sm:px-6 lg:px-8">
          <div className="mb-6 flex items-baseline justify-between gap-4">
            <h2 id="latest-articles" className="text-3xl font-black text-white">מאמרים אחרונים</h2>
            <Link href="/blog" className="text-sm font-semibold text-cyan-300 hover:underline">לכל המאמרים</Link>
          </div>
          <div className="grid gap-4 md:grid-cols-3">
            {posts.slice(0, 3).map((post) => (
              <Link key={post.slug} href={`/blog/${post.slug}`} className="glass group rounded-2xl border border-white/10 p-6 hover:border-cyan-500/40">
                <time dateTime={post.isoDate} className="text-xs text-slate-400">{post.date}</time>
                <h3 className="mt-2 text-lg font-bold text-white group-hover:text-cyan-300">{post.title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-slate-300">{post.excerpt}</p>
              </Link>
            ))}
          </div>
        </section>
        <Contact />
      </main>
      <Footer />
    </AboutProvider>
  );
}
