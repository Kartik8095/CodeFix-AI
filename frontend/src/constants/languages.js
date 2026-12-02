export const SUPPORTED_LANGUAGES = [
  {
    id: 'python',
    label: 'Python',
    monacoId: 'python',
    fileName: 'main.py',
    tabSize: 4,
    starterCode: `def calculate_average(numbers):
    total = 0
    for num in numbers:
        total += num
    return total / len(numbers)


if __name__ == "__main__":
    scores = [85, 92, 78]
    print("Average:", calculate_average(scores))
`,
  },
  {
    id: 'java',
    label: 'Java',
    monacoId: 'java',
    fileName: 'Main.java',
    tabSize: 4,
    starterCode: `public class Main {
    public static double calculateAverage(int[] numbers) {
        int total = 0;
        for (int num : numbers) {
            total += num;
        }
        return (double) total / numbers.length;
    }

    public static void main(String[] args) {
        int[] scores = {85, 92, 78};
        System.out.println("Average: " + calculateAverage(scores));
    }
}
`,
  },
  {
    id: 'c',
    label: 'C',
    monacoId: 'c',
    fileName: 'main.c',
    tabSize: 4,
    starterCode: `#include <stdio.h>

double calculate_average(const int numbers[], int length) {
    int total = 0;
    for (int i = 0; i < length; i++) {
        total += numbers[i];
    }
    return (double)total / length;
}

int main(void) {
    int scores[] = {85, 92, 78};
    int count = sizeof(scores) / sizeof(scores[0]);
    printf("Average: %.2f\\n", calculate_average(scores, count));
    return 0;
}
`,
  },
  {
    id: 'cpp',
    label: 'C++',
    monacoId: 'cpp',
    fileName: 'main.cpp',
    tabSize: 4,
    starterCode: `#include <iostream>
#include <vector>

double calculateAverage(const std::vector<int>& numbers) {
    int total = 0;
    for (int num : numbers) {
        total += num;
    }
    return static_cast<double>(total) / numbers.size();
}

int main() {
    std::vector<int> scores = {85, 92, 78};
    std::cout << "Average: " << calculateAverage(scores) << std::endl;
    return 0;
}
`,
  },
  {
    id: 'javascript',
    label: 'JavaScript',
    monacoId: 'javascript',
    fileName: 'index.js',
    tabSize: 2,
    starterCode: `function calculateAverage(numbers) {
  let total = 0;
  for (const num of numbers) {
    total += num;
  }
  return total / numbers.length;
}

const scores = [85, 92, 78];
console.log("Average:", calculateAverage(scores));
`,
  },
];

export const LANGUAGE_MAP = Object.fromEntries(
  SUPPORTED_LANGUAGES.map((lang) => [lang.id, lang])
);

export function createInitialCodeMap() {
  return Object.fromEntries(
    SUPPORTED_LANGUAGES.map((lang) => [lang.id, lang.starterCode])
  );
}
