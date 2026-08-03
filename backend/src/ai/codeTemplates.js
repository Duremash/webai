// Curated code snippet library keyed by [topic][language].
// Rule-based generation: we match the user's request to a topic + language,
// then return real, working code — not placeholders.

const SNIPPETS = {
  fizzbuzz: {
    javascript: `for (let i = 1; i <= 100; i++) {\n  if (i % 15 === 0) console.log("FizzBuzz");\n  else if (i % 3 === 0) console.log("Fizz");\n  else if (i % 5 === 0) console.log("Buzz");\n  else console.log(i);\n}`,
    python: `for i in range(1, 101):\n    if i % 15 == 0:\n        print("FizzBuzz")\n    elif i % 3 == 0:\n        print("Fizz")\n    elif i % 5 == 0:\n        print("Buzz")\n    else:\n        print(i)`,
    java: `public class FizzBuzz {\n    public static void main(String[] args) {\n        for (int i = 1; i <= 100; i++) {\n            if (i % 15 == 0) System.out.println("FizzBuzz");\n            else if (i % 3 == 0) System.out.println("Fizz");\n            else if (i % 5 == 0) System.out.println("Buzz");\n            else System.out.println(i);\n        }\n    }\n}`,
    cpp: `#include <iostream>\nusing namespace std;\n\nint main() {\n    for (int i = 1; i <= 100; i++) {\n        if (i % 15 == 0) cout << "FizzBuzz\\n";\n        else if (i % 3 == 0) cout << "Fizz\\n";\n        else if (i % 5 == 0) cout << "Buzz\\n";\n        else cout << i << "\\n";\n    }\n    return 0;\n}`,
    csharp: `for (int i = 1; i <= 100; i++)\n{\n    if (i % 15 == 0) Console.WriteLine("FizzBuzz");\n    else if (i % 3 == 0) Console.WriteLine("Fizz");\n    else if (i % 5 == 0) Console.WriteLine("Buzz");\n    else Console.WriteLine(i);\n}`,
    php: `<?php\nfor ($i = 1; $i <= 100; $i++) {\n    if ($i % 15 == 0) echo "FizzBuzz\\n";\n    elseif ($i % 3 == 0) echo "Fizz\\n";\n    elseif ($i % 5 == 0) echo "Buzz\\n";\n    else echo "$i\\n";\n}`,
    typescript: `for (let i: number = 1; i <= 100; i++) {\n  if (i % 15 === 0) console.log("FizzBuzz");\n  else if (i % 3 === 0) console.log("Fizz");\n  else if (i % 5 === 0) console.log("Buzz");\n  else console.log(i);\n}`,
  },
  factorial: {
    javascript: `function factorial(n) {\n  if (n < 0) throw new Error("n должно быть >= 0");\n  return n <= 1 ? 1 : n * factorial(n - 1);\n}\n\nconsole.log(factorial(5)); // 120`,
    python: `def factorial(n):\n    if n < 0:\n        raise ValueError("n должно быть >= 0")\n    return 1 if n <= 1 else n * factorial(n - 1)\n\nprint(factorial(5))  # 120`,
    java: `public class Factorial {\n    static long factorial(int n) {\n        if (n < 0) throw new IllegalArgumentException("n должно быть >= 0");\n        return n <= 1 ? 1 : n * factorial(n - 1);\n    }\n    public static void main(String[] args) {\n        System.out.println(factorial(5)); // 120\n    }\n}`,
    cpp: `#include <iostream>\nusing namespace std;\n\nlong long factorial(int n) {\n    if (n <= 1) return 1;\n    return n * factorial(n - 1);\n}\n\nint main() {\n    cout << factorial(5) << endl; // 120\n    return 0;\n}`,
    csharp: `static long Factorial(int n) => n <= 1 ? 1 : n * Factorial(n - 1);\n\n// Console.WriteLine(Factorial(5)); // 120`,
    php: `<?php\nfunction factorial($n) {\n    return $n <= 1 ? 1 : $n * factorial($n - 1);\n}\necho factorial(5); // 120`,
    typescript: `function factorial(n: number): number {\n  return n <= 1 ? 1 : n * factorial(n - 1);\n}\n\nconsole.log(factorial(5)); // 120`,
  },
  fibonacci: {
    javascript: `function fibonacci(n) {\n  const seq = [0, 1];\n  for (let i = 2; i < n; i++) seq.push(seq[i - 1] + seq[i - 2]);\n  return seq.slice(0, n);\n}\n\nconsole.log(fibonacci(10));`,
    python: `def fibonacci(n):\n    seq = [0, 1]\n    for i in range(2, n):\n        seq.append(seq[-1] + seq[-2])\n    return seq[:n]\n\nprint(fibonacci(10))`,
    java: `public class Fibonacci {\n    static int[] fibonacci(int n) {\n        int[] seq = new int[n];\n        if (n > 0) seq[0] = 0;\n        if (n > 1) seq[1] = 1;\n        for (int i = 2; i < n; i++) seq[i] = seq[i - 1] + seq[i - 2];\n        return seq;\n    }\n}`,
    cpp: `#include <vector>\n#include <iostream>\nusing namespace std;\n\nvector<long long> fibonacci(int n) {\n    vector<long long> seq = {0, 1};\n    for (int i = 2; i < n; i++) seq.push_back(seq[i-1] + seq[i-2]);\n    seq.resize(n);\n    return seq;\n}`,
    csharp: `static List<long> Fibonacci(int n) {\n    var seq = new List<long> { 0, 1 };\n    for (int i = 2; i < n; i++) seq.Add(seq[i - 1] + seq[i - 2]);\n    return seq.GetRange(0, n);\n}`,
    php: `<?php\nfunction fibonacci($n) {\n    $seq = [0, 1];\n    for ($i = 2; $i < $n; $i++) $seq[] = $seq[$i-1] + $seq[$i-2];\n    return array_slice($seq, 0, $n);\n}`,
    typescript: `function fibonacci(n: number): number[] {\n  const seq = [0, 1];\n  for (let i = 2; i < n; i++) seq.push(seq[i - 1] + seq[i - 2]);\n  return seq.slice(0, n);\n}`,
  },
  bubblesort: {
    javascript: `function bubbleSort(arr) {\n  const a = [...arr];\n  for (let i = 0; i < a.length; i++) {\n    for (let j = 0; j < a.length - i - 1; j++) {\n      if (a[j] > a[j + 1]) [a[j], a[j + 1]] = [a[j + 1], a[j]];\n    }\n  }\n  return a;\n}\n\nconsole.log(bubbleSort([5, 2, 9, 1, 5, 6]));`,
    python: `def bubble_sort(arr):\n    a = arr.copy()\n    n = len(a)\n    for i in range(n):\n        for j in range(n - i - 1):\n            if a[j] > a[j + 1]:\n                a[j], a[j + 1] = a[j + 1], a[j]\n    return a\n\nprint(bubble_sort([5, 2, 9, 1, 5, 6]))`,
    java: `static int[] bubbleSort(int[] arr) {\n    int[] a = arr.clone();\n    for (int i = 0; i < a.length; i++) {\n        for (int j = 0; j < a.length - i - 1; j++) {\n            if (a[j] > a[j + 1]) {\n                int t = a[j]; a[j] = a[j + 1]; a[j + 1] = t;\n            }\n        }\n    }\n    return a;\n}`,
    cpp: `#include <vector>\nusing namespace std;\n\nvector<int> bubbleSort(vector<int> a) {\n    for (size_t i = 0; i < a.size(); i++)\n        for (size_t j = 0; j < a.size() - i - 1; j++)\n            if (a[j] > a[j + 1]) swap(a[j], a[j + 1]);\n    return a;\n}`,
    csharp: `static int[] BubbleSort(int[] arr) {\n    var a = (int[])arr.Clone();\n    for (int i = 0; i < a.Length; i++)\n        for (int j = 0; j < a.Length - i - 1; j++)\n            if (a[j] > a[j + 1]) (a[j], a[j + 1]) = (a[j + 1], a[j]);\n    return a;\n}`,
    php: `<?php\nfunction bubbleSort($arr) {\n    $a = $arr;\n    $n = count($a);\n    for ($i = 0; $i < $n; $i++)\n        for ($j = 0; $j < $n - $i - 1; $j++)\n            if ($a[$j] > $a[$j+1]) { $t = $a[$j]; $a[$j] = $a[$j+1]; $a[$j+1] = $t; }\n    return $a;\n}`,
    typescript: `function bubbleSort(arr: number[]): number[] {\n  const a = [...arr];\n  for (let i = 0; i < a.length; i++) {\n    for (let j = 0; j < a.length - i - 1; j++) {\n      if (a[j] > a[j + 1]) [a[j], a[j + 1]] = [a[j + 1], a[j]];\n    }\n  }\n  return a;\n}`,
  },
  palindrome: {
    javascript: `function isPalindrome(str) {\n  const clean = str.toLowerCase().replace(/[^a-zа-яё0-9]/gi, "");\n  return clean === clean.split("").reverse().join("");\n}\n\nconsole.log(isPalindrome("А роза упала на лапу Азора")); // true`,
    python: `def is_palindrome(s):\n    clean = "".join(ch.lower() for ch in s if ch.isalnum())\n    return clean == clean[::-1]\n\nprint(is_palindrome("А роза упала на лапу Азора"))  # True`,
    java: `static boolean isPalindrome(String s) {\n    String clean = s.toLowerCase().replaceAll("[^a-zа-яё0-9]", "");\n    return clean.equals(new StringBuilder(clean).reverse().toString());\n}`,
    cpp: `#include <string>\n#include <algorithm>\nusing namespace std;\n\nbool isPalindrome(string s) {\n    string clean;\n    for (char c : s) if (isalnum((unsigned char)c)) clean += tolower(c);\n    string rev(clean.rbegin(), clean.rend());\n    return clean == rev;\n}`,
    csharp: `static bool IsPalindrome(string s) {\n    var clean = new string(s.ToLower().Where(char.IsLetterOrDigit).ToArray());\n    var rev = new string(clean.Reverse().ToArray());\n    return clean == rev;\n}`,
    php: `<?php\nfunction isPalindrome($s) {\n    $clean = preg_replace('/[^a-zа-яё0-9]/iu', '', mb_strtolower($s));\n    return $clean === implode('', array_reverse(mb_str_split($clean)));\n}`,
    typescript: `function isPalindrome(str: string): boolean {\n  const clean = str.toLowerCase().replace(/[^a-zа-яё0-9]/gi, "");\n  return clean === clean.split("").reverse().join("");\n}`,
  },
  prime: {
    javascript: `function isPrime(n) {\n  if (n < 2) return false;\n  for (let i = 2; i * i <= n; i++) {\n    if (n % i === 0) return false;\n  }\n  return true;\n}`,
    python: `def is_prime(n):\n    if n < 2:\n        return False\n    i = 2\n    while i * i <= n:\n        if n % i == 0:\n            return False\n        i += 1\n    return True`,
    java: `static boolean isPrime(int n) {\n    if (n < 2) return false;\n    for (int i = 2; (long) i * i <= n; i++) {\n        if (n % i == 0) return false;\n    }\n    return true;\n}`,
    cpp: `bool isPrime(int n) {\n    if (n < 2) return false;\n    for (int i = 2; (long long)i * i <= n; i++)\n        if (n % i == 0) return false;\n    return true;\n}`,
    csharp: `static bool IsPrime(int n) {\n    if (n < 2) return false;\n    for (int i = 2; (long)i * i <= n; i++)\n        if (n % i == 0) return false;\n    return true;\n}`,
    php: `<?php\nfunction isPrime($n) {\n    if ($n < 2) return false;\n    for ($i = 2; $i * $i <= $n; $i++) {\n        if ($n % $i === 0) return false;\n    }\n    return true;\n}`,
    typescript: `function isPrime(n: number): boolean {\n  if (n < 2) return false;\n  for (let i = 2; i * i <= n; i++) {\n    if (n % i === 0) return false;\n  }\n  return true;\n}`,
  },
  todo: {
    html: `<!DOCTYPE html>\n<html lang="ru">\n<head>\n<meta charset="UTF-8">\n<title>Список дел</title>\n<style>\n  body { font-family: sans-serif; max-width: 480px; margin: 40px auto; }\n  li { display: flex; justify-content: space-between; padding: 8px; border-bottom: 1px solid #eee; }\n  input[type=text] { width: 70%; padding: 8px; }\n</style>\n</head>\n<body>\n  <h1>Список дел</h1>\n  <input type="text" id="taskInput" placeholder="Новая задача">\n  <button onclick="addTask()">Добавить</button>\n  <ul id="taskList"></ul>\n\n<script>\n  function addTask() {\n    const input = document.getElementById("taskInput");\n    if (!input.value.trim()) return;\n    const li = document.createElement("li");\n    li.innerHTML = \`<span></span><button>Удалить</button>\`;\n    li.querySelector("span").textContent = input.value;\n    li.querySelector("button").onclick = () => li.remove();\n    document.getElementById("taskList").appendChild(li);\n    input.value = "";\n  }\n</script>\n</body>\n</html>`,
  },
  calculator: {
    html: `<!DOCTYPE html>\n<html lang="ru">\n<head>\n<meta charset="UTF-8">\n<title>Калькулятор</title>\n<style>\n  .calc { max-width: 260px; margin: 40px auto; font-family: sans-serif; }\n  input { width: 100%; padding: 10px; font-size: 20px; margin-bottom: 8px; text-align: right; }\n  .grid { display: grid; grid-template-columns: repeat(4, 1fr); gap: 6px; }\n  button { padding: 16px; font-size: 18px; cursor: pointer; }\n</style>\n</head>\n<body>\n<div class="calc">\n  <input id="display" readonly>\n  <div class="grid" id="buttons"></div>\n</div>\n<script>\n  const display = document.getElementById("display");\n  const keys = ["7","8","9","/","4","5","6","*","1","2","3","-","0",".","=","+","C"];\n  const buttons = document.getElementById("buttons");\n  keys.forEach(k => {\n    const btn = document.createElement("button");\n    btn.textContent = k;\n    btn.onclick = () => handle(k);\n    buttons.appendChild(btn);\n  });\n  function handle(k) {\n    if (k === "C") { display.value = ""; return; }\n    if (k === "=") {\n      try { display.value = Function('"use strict";return (' + display.value + ')')(); }\n      catch { display.value = "Ошибка"; }\n      return;\n    }\n    display.value += k;\n  }\n</script>\n</body>\n</html>`,
    python: `def calculator():\n    print("Простой калькулятор (для выхода: q)")\n    while True:\n        expr = input("Выражение: ")\n        if expr == "q":\n            break\n        try:\n            # eval используется только для простого учебного примера\n            print("=", eval(expr, {"__builtins__": {}}))\n        except Exception as e:\n            print("Ошибка:", e)\n\ncalculator()`,
  },
  sql_basics: {
    sql: `-- Создание таблицы\nCREATE TABLE users (\n    id INTEGER PRIMARY KEY,\n    name VARCHAR(100) NOT NULL,\n    email VARCHAR(150) UNIQUE NOT NULL,\n    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP\n);\n\n-- Вставка данных\nINSERT INTO users (name, email) VALUES ('Димаш', 'dimash@example.com');\n\n-- Выборка с условием и сортировкой\nSELECT id, name, email\nFROM users\nWHERE created_at > '2026-01-01'\nORDER BY name ASC;\n\n-- JOIN двух таблиц\nSELECT orders.id, users.name, orders.total\nFROM orders\nJOIN users ON orders.user_id = users.id;`,
  },
  rest_api: {
    javascript: `const express = require("express");\nconst app = express();\napp.use(express.json());\n\nlet items = [];\n\napp.get("/items", (req, res) => res.json(items));\n\napp.post("/items", (req, res) => {\n  const item = { id: Date.now(), ...req.body };\n  items.push(item);\n  res.status(201).json(item);\n});\n\napp.delete("/items/:id", (req, res) => {\n  items = items.filter(i => i.id !== Number(req.params.id));\n  res.status(204).end();\n});\n\napp.listen(3000, () => console.log("API запущен на порту 3000"));`,
    python: `from flask import Flask, request, jsonify\n\napp = Flask(__name__)\nitems = []\n\n@app.route("/items", methods=["GET"])\ndef get_items():\n    return jsonify(items)\n\n@app.route("/items", methods=["POST"])\ndef add_item():\n    item = request.json\n    items.append(item)\n    return jsonify(item), 201\n\nif __name__ == "__main__":\n    app.run(port=3000)`,
  },
  center_div: {
    css: `/* Способ 1: Flexbox (самый универсальный) */\n.container {\n  display: flex;\n  justify-content: center;\n  align-items: center;\n  min-height: 100vh;\n}\n\n/* Способ 2: Grid */\n.container {\n  display: grid;\n  place-items: center;\n  min-height: 100vh;\n}\n\n/* Способ 3: Абсолютное позиционирование */\n.centered {\n  position: absolute;\n  top: 50%;\n  left: 50%;\n  transform: translate(-50%, -50%);\n}`,
  },
};

const LANGUAGE_ALIASES = {
  javascript: ['javascript', 'js', 'джава скрипт', 'джаваскрипт'],
  typescript: ['typescript', 'ts', 'тайпскрипт'],
  python: ['python', 'py', 'питон', 'пайтон'],
  java: ['java', 'джава'],
  cpp: ['c++', 'cpp', 'си плюс плюс', 'плюсы'],
  csharp: ['c#', 'csharp', 'си шарп'],
  php: ['php', 'пхп'],
  sql: ['sql', 'скл', 'эскюэль'],
  html: ['html', 'хтмл'],
  css: ['css', 'сss', 'стили'],
};

function detectLanguage(text) {
  const lower = text.toLowerCase();
  for (const [lang, aliases] of Object.entries(LANGUAGE_ALIASES)) {
    if (aliases.some((a) => lower.includes(a))) return lang;
  }
  return null;
}

const TOPIC_KEYWORDS = {
  fizzbuzz: ['fizzbuzz', 'фаззбаз', 'physbuz'],
  factorial: ['факториал', 'factorial'],
  fibonacci: ['фибоначчи', 'fibonacci'],
  bubblesort: ['сортировк', 'sort', 'пузырьк'],
  palindrome: ['палиндром', 'palindrome'],
  prime: ['простое число', 'простых чисел', 'prime number', 'простое ли'],
  todo: ['todo', 'список дел', 'таск-лист', 'тудушк'],
  calculator: ['калькулятор', 'calculator'],
  sql_basics: ['таблиц', 'sql запрос', 'select', 'join'],
  rest_api: ['api', 'rest', 'сервер на', 'бэкенд', 'backend'],
  center_div: ['центрировать', 'выровнять по центру', 'center div', 'по центру'],
};

function detectTopic(text) {
  const lower = text.toLowerCase();
  for (const [topic, keywords] of Object.entries(TOPIC_KEYWORDS)) {
    if (keywords.some((k) => lower.includes(k))) return topic;
  }
  return null;
}

function getSnippet(topic, language) {
  const byTopic = SNIPPETS[topic];
  if (!byTopic) return null;
  if (language && byTopic[language]) return { language, code: byTopic[language] };
  // fall back to the first available language for topics like html/sql that are language-fixed
  const firstLang = Object.keys(byTopic)[0];
  return { language: firstLang, code: byTopic[firstLang] };
}

module.exports = { detectLanguage, detectTopic, getSnippet, SNIPPETS };
