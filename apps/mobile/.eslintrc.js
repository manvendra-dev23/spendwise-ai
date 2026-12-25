module.exports = {
  root: true,
  extends: '@react-native',
  overrides: [
    {
      files: ['*.ts', '*.tsx'],
      rules: {
        '@typescript-eslint/no-restricted-imports': [
          'error',
          {
            paths: [
              {
                name: 'lucide-react-native',
                message:
                  'Import icons from src/ui/icons.ts: the package root bundles all ~2,200 icons (Metro has no tree shaking).',
                allowTypeImports: true,
              },
            ],
          },
        ],
      },
    },
    {
      files: ['src/ui/icons.ts'],
      rules: { '@typescript-eslint/no-restricted-imports': 'off' },
    },
  ],
};
