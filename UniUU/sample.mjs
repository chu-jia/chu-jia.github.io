// The sample course is written by hand, so the whole flow works without AI.
export const SAMPLE = {
  course: { name: 'Data Science Basics (sample)', school: 'Sample University', code: 'DS101', term: 'sample', exam: null, explainLang: 'English', quizLang: 'English' },
  title: 'Overfitting and cross-validation',
  pages: [
    { n: 1, text: 'What is overfitting?\n\nLow error on the training data, high error on new data.\nThe model memorised the noise, not the pattern behind it.\n\nExample: training error 2%, test error 21%.' },
    { n: 2, text: 'Model complexity\n\nToo simple: training and test error are both high (underfitting).\nToo complex: training error low, test error high (overfitting).\nGoal: the lowest error on new data.' },
    { n: 3, text: 'Splitting the data\n\nTraining set: fits the model parameters.\nValidation set: compares models and picks hyperparameters.\nTest set: used once at the end to estimate real performance.\n\nTuning on the test set makes its result too optimistic.' },
    { n: 4, text: 'K-fold cross-validation\n\n1. Split the data into K folds.\n2. Validate on 1 fold, train on the other K−1.\n3. Repeat K times and average the K validation errors.\n\nEach sample is validation data exactly once.' },
    { n: 5, text: 'L2 regularisation\n\nLoss = training error + λ × sum of squared weights\n\nLarger λ means smaller weights and a smoother model.\nIf λ is too large, the model underfits.\nChoose λ by cross-validation.' },
    { n: 6, text: 'Summary\n\nDetect: compare training and validation error.\nFix: more data, a simpler model, regularisation.\nChoose: use cross-validation, not the test set.' },
  ],
  points: [
    { title: 'Overfitting: it memorised the answers, not the method', page: 1, body: 'An overfitted model is almost perfect on its training data and gets much worse on new data. Look at the gap between the two errors: 2% in training and 21% in testing is a textbook case.', key: 'low training error, high error on new data, and a big gap between them.', trap: 'a low training error alone does not mean the model is good.' },
    { title: 'Complexity: too simple and too complex both fail', page: 2, body: 'A model that is too simple misses even the pattern in the training data, so both errors are high: underfitting. One that is too complex learns the noise as well: overfitting. We want the point where error on new data is lowest.', key: 'both errors high means underfitting; only the new-data error high means overfitting.', trap: 'simplifying an underfitting model makes it worse.' },
    { title: 'Three sets, one job each', page: 3, body: 'The training set teaches the parameters, the validation set picks the model and hyperparameters, and the test set is used once at the end. If you keep tuning against the test set, you have seen the exam in advance and the final score means little.', key: 'tune on the validation set; touch the test set once, at the end.', trap: 'choosing hyperparameters on the test set makes results look too good.' },
    { title: 'K-fold: everyone takes a turn as the test', page: 4, body: 'Split the data into K folds, hold one out for validation, train on the rest, do this K times and average the K errors. Every sample is validated once, so the result does not hang on one lucky split.', key: 'train K times, validate each sample exactly once, then average.', trap: 'you do not pick the best of the K rounds.' },
    { title: 'L2 regularisation: a little drag on the weights', page: 5, body: 'Add λ times the sum of squared weights to the training error. To keep the total low, the weights have to stay small, which makes the model smoother. If λ is too large the model cannot learn anything and underfits, so choose λ by cross-validation.', key: 'larger λ, smaller weights; too large and it underfits.', trap: 'bigger λ is not always better.' },
  ],
  quiz: [
    { id: 's1', topic: 'Overfitting', level: 'recall', page: 1, q: 'A model has 2% training error and 21% test error. What is most likely?', options: ['The model underfits', 'The model overfits', 'The model fits just right', 'The test set must be mislabelled'], answer: 1, why: 'Training error is low and new-data error is much higher. That gap is typical of overfitting.' },
    { id: 's2', topic: 'Model complexity', level: 'apply', page: 2, q: 'Training and validation error are both high. What should you try first?', options: ['Stronger regularisation', 'A simpler model', 'A more expressive model', 'Tune directly on the test set'], answer: 2, why: 'Both errors high means underfitting: the model is too simple, so give it more expressive power.' },
    { id: 's3', topic: 'Data splits', level: 'apply', page: 3, q: 'Lin wants to choose one of three models. What should she compare?', options: ['Error on the training set', 'Error on the validation set', 'Error on the test set', 'The sum of all three errors'], answer: 1, why: 'Models are compared on the validation set. The test set waits until the end, to estimate how the chosen model really performs.' },
    { id: 's4', topic: 'Cross-validation', level: 'apply', page: 4, q: 'You evaluate a model with 5-fold cross-validation. How often is each sample used for validation?', options: ['0 times', 'Once', '4 times', '5 times'], answer: 1, why: 'There are 5 folds and each validates once, so every sample is validated once and trained on 4 times.' },
    { id: 's5', topic: 'Regularisation', level: 'analyse', page: 5, q: 'You raise the L2 λ from 0.01 to 1000 and both training and validation error jump. What is the likely cause?', options: ['Weights became too large; it overfits', 'Weights were squeezed too small; it underfits', 'Too many cross-validation folds', 'Test data leaked into the training set'], answer: 1, why: 'With a huge λ the weights are pushed close to 0, the model learns nothing, and both errors rise. That is underfitting.' },
  ],
  faq: [
    { q: 'How do I spot overfitting at a glance?', a: 'Plot training and validation error. If training error keeps falling while validation error starts rising after some point, everything past that point is overfitting. One line alone cannot show it.', pages: [1, 6] },
    { q: 'What is the difference between validation and test sets?', a: 'You can use the validation set again and again to pick models and hyperparameters. The test set is used once at the end to show how the chosen model does on new data. If you pick models with it, it becomes a validation set and you have no trustworthy final score.', pages: [3] },
    { q: 'Should K be 5 or 10?', a: 'The slides do not fix K. In general, a larger K trains on more data each round but needs more rounds. 5 and 10 are common; with a lot of data, 5 saves time.', pages: [4] },
  ],
  story: {
    point: 'Overfitting: it memorised the answers, not the method', world: 'Cooking', page: 1,
    story: 'Lin practised tomato and eggs in her own kitchen only. She noted every detail: left burner, heat on three, ten extra seconds for the old pan. By the twentieth try it was almost perfect.\n\nAt a friend’s place she followed her notes and the eggs burned. The pan was new and the flame stronger. Then it clicked: she had memorised the moods of her own kitchen, not the rule “take the eggs off as soon as they set”. Nearly perfect at home, much worse anywhere else: that is overfitting.\n\nFrom then on she cooked every new dish in a second kitchen too. Only when it tasted good in both did she say she had learned it.',
    card: ['Training data = her own kitchen, new data = her friend’s kitchen', 'Low training error, high new-data error and a big gap: overfitting', 'The cause: memorising noise (the old pan’s moods) instead of the rule'],
    trap: '“It tastes great at home” does not prove you learned to cook. In the same way, a low training error does not prove a good model.',
    checked: true,
  },
  posts: [
    { uid: 'demo-b', anon: true, page: 4, title: 'After K-fold, which model do I actually use?', body: 'I trained 5 times and have 5 models. Which one goes in my assignment?', replies: [{ uid: 'demo-a', helpful: true, body: 'Usually none of them. K-fold is for choosing hyperparameters. Once chosen, retrain on all the training data and use that model.' }] },
    { uid: 'demo-c', anon: false, page: 5, title: 'Which values of λ should I try?', body: 'The lecturer only said to use cross-validation, not which range.', replies: [] },
  ],
};
