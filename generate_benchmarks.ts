
import fs from 'fs';

const categories = [
  "Algorithm Implementation",
  "System Design",
  "Bug Fixing",
  "Optimization",
  "Security Audit",
  "Documentation",
  "Refactoring",
  "Database Schema Design",
  "API Design",
  "Testing"
];

const languages = ["Python", "JavaScript", "TypeScript", "Rust", "Go", "C++", "Java"];

const tasks = [];

for (let i = 1; i <= 500; i++) {
  const category = categories[i % categories.length];
  const lang = languages[i % languages.length];
  tasks.push({
    id: `bench-${i}`,
    category,
    language: lang,
    goal: `Task ${i}: ${category} for a ${lang} project. Implement a production-grade solution for ${category.toLowerCase()} scenario ${i}.`,
    complexity: (i % 5) + 1,
    expected_outcome: "Production-ready code with documentation and tests."
  });
}

fs.writeFileSync('benchmarks.json', JSON.stringify(tasks, null, 2));
console.log("Generated 500 benchmark tasks in benchmarks.json");
