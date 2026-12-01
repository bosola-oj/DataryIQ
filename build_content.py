# Converts the plain-text lesson files into JSON for the app.
import json, re, glob, sys

def parse(text):
    lessons = []
    for block in re.split(r'^=== ', text, flags=re.M)[1:]:
        head, *rest = block.split('\n', 1)
        lid, title, mins = [x.strip() for x in head.split('|')]
        lesson = {'id': lid, 'title': title, 'minutes': int(mins), 'cards': [], 'flash': []}
        for cb in re.split(r'^--- ', rest[0] if rest else '', flags=re.M)[1:]:
            chead, _, body = cb.partition('\n')
            body = body.strip()
            kind, _, ctitle = chead.partition(':')
            kind, ctitle = kind.strip(), ctitle.strip()
            beyond = '[beyond]' in ctitle
            ctitle = ctitle.replace('[beyond]', '').strip()
            if kind == 'quiz':
                lines = body.split('\n')
                q = [l for l in lines if not l.startswith('*')]
                opts = [l for l in lines if l.startswith('*')]
                card = {'t': 'quiz', 'q': '\n'.join(q).strip(), 'o': [], 'f': [], 'a': None}
                for i, o in enumerate(opts):
                    correct = o.startswith('*+')
                    txt, _, fb = o[2:].partition('||') if correct else o[1:].partition('||')
                    card['o'].append(txt.strip()); card['f'].append(fb.strip())
                    if correct: card['a'] = i
                assert card['a'] is not None, (lid, card['q'])
                lesson['cards'].append(card)
            elif kind == 'real':
                q, _, ans = body.partition('\n')
                lesson['cards'].append({'t': 'real', 'h': ctitle, 'q': q.removeprefix('Q:').strip(), 'b': ans.strip()})
            elif kind == 'flash':
                for m in re.finditer(r'^Q:(.*?)\nA:(.*?)(?=\nQ:|\Z)', body, flags=re.M | re.S):
                    lesson['flash'].append({'q': m.group(1).strip(), 'a': m.group(2).strip()})
            else:
                c = {'t': kind, 'h': ctitle, 'b': body}
                if beyond: c['x'] = 1
                lesson['cards'].append(c)
        # last 2 flashcards also appear as Recall cards at the end of the lesson
        for fc in lesson['flash'][:2]:
            lesson['cards'].append({'t': 'recall', 'q': fc['q'], 'a': fc['a']})
        lessons.append(lesson)
    return lessons

# One entry per finished topic: which lesson files feed which app data file.
TOPICS = {
    'pandas': dict(name='Pandas Essentials', blurb='Load, inspect, select, clean and summarise tables of data with Python.',
                   files='content/pandas_part*.txt'),
    'sql': dict(name='SQL & Databases', blurb='Query, filter, group and join data in relational databases, from first SELECT to window functions.',
                files='content/sql_part*.txt'),
    'excel': dict(name='Excel for Analysis', blurb='Formulas, lookups, cleaning, statistics, pivot tables and charts: Excel the way analysts use it.',
                  files='content/excel_part*.txt'),
    'wrangling': dict(name='Data Cleaning & Wrangling', blurb='Combine, reshape, group and clean messy data with Pandas: merge, groupby, pivot, apply and more.',
                      files='content/wrangling_part*.txt'),
    'python': dict(name='Python Basics', blurb='Variables, data types, strings, lists, dictionaries, loops, functions and debugging, from zero.',
                   files='content/python_part*.txt'),
    'pyviz': dict(name='Data Visualisation in Python', blurb='Matplotlib and Seaborn charts for counts, distributions, relationships and trends, designed clearly and honestly.', files='content/pyviz_part*.txt'),
    'tableau': dict(name='Tableau & Data Visualisation', blurb='Connect, combine and calculate in Tableau, then build charts, interactive dashboards, KPIs and data stories.', files='content/tableau_part*.txt'),
    'regression': dict(name='Regression', blurb='Hypothesis tests, A/B tests and linear regression in Python: fit, evaluate, interpret and explain predictions.', files='content/regression_part*.txt'),
    'classification': dict(name='Machine Learning: Classification', blurb='Logistic regression, decision trees and random forests: predict who will churn, and judge models with the right metrics.', files='content/classification_part*.txt'),
    'clustering': dict(name='Clustering & Segmentation', blurb='Group similar customers with k-means, hierarchical clustering and RFM, choose k, and turn segments into actions. Plus SVMs.', files='content/clustering_part*.txt'),
    'nlp': dict(name='Text Analytics & NLP', blurb='Clean and explore text, score sentiment with VADER and TextBlob, train a Naive Bayes classifier, and use LLMs responsibly.', files='content/nlp_part*.txt'),
    'r': dict(name='R Programming', blurb='R from zero: vectors, data frames, dplyr, stringr and ggplot2, then statistics, regression and k-means in R.', files='content/r_part*.txt'),
    'apis': dict(name='APIs & Web Data', blurb='Get data from web pages, APIs and databases with Python: Beautiful Soup, requests, JSON, API keys and SQL.', files='content/apis_part*.txt'),
    'foundations': dict(name='Data Analytics Foundations', blurb='The analyst role, types and sources of data, the analytics process, problem framing, stakeholders, data quality and GDPR.', files='content/foundations_part*.txt'),
    'storytelling': dict(name='Data Storytelling', blurb='Structure data stories, present with impact, and communicate responsibly: ethics, bias, de-identification, UK GDPR and accessibility.', files='content/storytelling_part*.txt'),
}

for tid, cfg in TOPICS.items():
    topic = {'id': tid, 'name': cfg['name'], 'blurb': cfg['blurb'], 'lessons': []}
    for f in sorted(glob.glob(cfg['files'])):
        topic['lessons'] += parse(open(f).read())
    json.dump(topic, open(f'docs/data/{tid}.json', 'w'), indent=1, ensure_ascii=False)
    n = lambda t: sum(1 for l in topic['lessons'] for c in l['cards'] if c['t'] == t)
    print(f"{tid}: {len(topic['lessons'])} lessons | {sum(len(l['cards']) for l in topic['lessons'])} cards | "
          f"{sum(len(l['flash']) for l in topic['lessons'])} flashcards | {n('quiz')} quizzes")
