// Real colour logos (SVG Logos, CC0) for the seeded skills, served from static/icons/skills.
// Skills without a product logo (Data Analysis, Machine Learning) return null and show as text only.
const FILES: Record<string, string> = {
  AWS: "aws",
  Docker: "docker-icon",
  Express: "express",
  Figma: "figma",
  Flutter: "flutter",
  Git: "git-icon",
  Go: "go",
  Java: "java",
  JavaScript: "javascript",
  Kotlin: "kotlin-icon",
  Kubernetes: "kubernetes",
  Laravel: "laravel",
  MongoDB: "mongodb-icon",
  MySQL: "mysql-icon",
  "Node.js": "nodejs-icon",
  PHP: "php",
  PostgreSQL: "postgresql",
  Python: "python",
  React: "react",
  "Spring Boot": "spring-icon",
  Svelte: "svelte-icon",
  Swift: "swift",
  TypeScript: "typescript-icon",
  Vue: "vue",
};

export function skillIcon(name: string) {
  return FILES[name] ? `/icons/skills/${FILES[name]}.svg` : null;
}
