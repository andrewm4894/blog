---
title: "Java Hello World cli using args4j"
date: 2019-05-01
categories: 
  - "java"
layout: post
---

A simple example of how to use [args4j](https://github.com/kohsuke/args4j) to add command line args to a simple "Hello World" type java application.

For example below command line execution would print "Hello arg4j!" instead of the default "Hello World!" if you don't pass any args.

```
$ java -jar helloWorldParamaterized --msg='Hello arg4j!' 
```

{% include gist.html user="andrewm4894" id="0e9d741126d7c8add261724868d4a844" %}
