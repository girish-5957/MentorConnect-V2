import "@fontsource-variable/inter";
import "@fontsource-variable/plus-jakarta-sans";
import "./globals.css";
import "./access.css";

export const metadata = {
  title: "MentorConnect | Campus mentorship",
  description:
    "Meet verified alumni, book mentoring sessions and learn from your campus community.",
};
export default function Layout({ children }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
