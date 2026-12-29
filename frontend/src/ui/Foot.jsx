import { Link } from "react-router-dom";
import Horizon from "./Horizon";

const LINKS = [["/past-papers", "Past papers"], ["/gpa-calculator", "GPA calculator"], ["/merit-calculator", "Merit calculator"], ["/about", "About"], ["/contact", "Contact"], ["/privacy", "Privacy policy"]];
export const Foot = () => (
  <footer className="relative overflow-hidden"><Horizon className="block h-44 w-full" />
    <div className="bg-ink text-bg"><div className="mx-auto flex max-w-6xl flex-wrap justify-between gap-6 px-5 pt-10 pb-28 md:pb-10"><p className="max-w-xs text-sm opacity-85">CampusConnect is made by students for students. It is not an official COMSATS website.</p>
      <nav aria-label="Footer" className="flex max-w-lg flex-wrap gap-x-6 font-semibold">{LINKS.map(([to, name]) => <Link key={to} to={to} className="flex min-h-11 items-center">{name}</Link>)}</nav></div></div>
  </footer>
);
