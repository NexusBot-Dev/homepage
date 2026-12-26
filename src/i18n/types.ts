export interface Dictionary {
  nav: {
    features: string;
    premium: string;
    wiki: string;
    dashboard: string;
    search: string;
    changelog: string;
    language: string;
    /** Tastenkürzel neben dem Suchfeld */
    searchShortcut: string;
    /** Screenreader-Text für den Menü-Knopf auf Handy und Tablet */
    menu: string;
    skipToContent: string;
  };
  /** Suche (Strg+K) */
  search: {
    placeholder: string;
    emptyTitle: string;
    emptyText: string;
    noResults: string;
    /** Solange der Suchindex lädt bzw. wenn das Laden fehlschlägt */
    loading: string;
    loadError: string;
    close: string;
    /** Beschreibung von Changelog-Treffern im Suchindex */
    changelogEntry: string;
  };
  footer: {
    featuresGroup: string;
    overview: string;
    premiumPromo: string;
    supportGroup: string;
    supportServer: string;
    docs: string;
    changelog: string;
    legalGroup: string;
    imprint: string;
    privacy: string;
    terms: string;
    rights: string;
    githubGroup: string;
    bot: string;
    website: string;
    dashboard: string;
  };
  hero: {
    titleLine1: string;
    titleHighlight: string;
    subtitle: string;
    inviteCta: string;
    discoverCta: string;
    /** {count}: abgerundete Zahl der Server (src/lib/server-count.ts) */
    serverCount: string;
    mockup: {
      serverName: string;
      channelsLabel: string;
      /** Knopf, der den automatischen Wechsel der Kanäle anhält bzw. fortsetzt */
      autoPause: string;
      autoPlay: string;
      channelLive: string;
      channelModLog: string;
      channelLevelUps: string;
      /** Rest des Discord-Fensters: Kategorien, Deko-Kanäle, Kanalkopf, Mitglieder, ältere Nachrichten */
      groupInfo: string;
      groupCommunity: string;
      groupTeam: string;
      groupVoice: string;
      channelRules: string;
      channelNews: string;
      channelVoice: string;
      topicLive: string;
      topicModLog: string;
      topicLevelUps: string;
      messageTo: string;
      roleStreamer: string;
      roleOnline: string;
      statusSelf: string;
      statusStreaming: string;
      statusModerator: string;
      statusVoice: string;
      timeHistoryModLog: string;
      historyModLog1: string;
      historyModLog2: string;
      timeHistoryLevelUps: string;
      historyLevelUps1: string;
      historyLevelUps2: string;
      sceneLive: string;
      sceneModLog: string;
      sceneLevelUps: string;
      timeLive: string;
      timeModLog: string;
      timeLevelUps: string;
      edited: string;
      footer: string;
      pingRole: string;
      liveCustomMessage: string;
      liveTitle: string;
      liveStreamTitle: string;
      categoryLabel: string;
      categoryBefore: string;
      categoryAfter: string;
      watchButton: string;
      previewAlt: string;
      automodTitle: string;
      fieldUser: string;
      fieldChannel: string;
      fieldRule: string;
      fieldTrigger: string;
      fieldAction: string;
      fieldEscalation: string;
      fieldMessage: string;
      ruleLinks: string;
      triggerInvite: string;
      actionBlocked: string;
      escalationStep: string;
      escalationCause: string;
      spamMessage: string;
      userIdFooter: string;
      memberMessage: string;
      levelUpTitle: string;
      levelUpBefore: string;
      levelUpLevel: string;
      levelUpAfter: string;
      rankUsed: string;
      rankAlt: string;
      /** Uhrzeit einer Nachricht wie in Discord, mit {time} */
      today: string;
      /** Weitere Szenen; Texte von Nexus wörtlich aus den Übersetzungen des Bots */
      welcome: {
        topic: string;
        scene: string;
        history1: string;
        history2: string;
        title: string;
        helloBefore: string;
        helloAfter: string;
        memberBefore: string;
        reply: string;
        greeting: string;
      };
      roles: {
        topic: string;
        scene: string;
        rulesTitle: string;
        rules: string[];
        title: string;
        description: string;
        pingInfo: string;
        player: string;
        playerInfo: string;
        giveaways: string;
        giveawaysInfo: string;
        yours: string;
        none: string;
      };
      giveaway: {
        topic: string;
        scene: string;
        intro: string;
        prize: string;
        description: string;
        winners: string;
        ends: string;
        endsIn: string;
        join: string;
        joined: string;
        alreadyJoined: string;
        leave: string;
        left: string;
        onlyYou: string;
      };
      ticket: {
        topic: string;
        scene: string;
        question1: string;
        answer1: string;
        question2: string;
        answer2: string;
        close: string;
        reply1: string;
        reply2: string;
        thanks: string;
      };
    };
  };
  cta: {
    title: string;
    subtitle: string;
    inviteButton: string;
    supportButton: string;
  };
  premium: {
    heading: string;
    headingHighlight: string;
    subtitlePrefix: string;
    subtitleBotWord: string;
    subtitleSuffix: string;
    free: {
      name: string;
      tagline: string;
      priceSuffix: string;
      cta: string;
      /** Kleingedrucktes unter dem Knopf */
      note: string;
      features: string[];
    };
    premiumPlan: {
      popularBadge: string;
      name: string;
      tagline: string;
      priceSuffix: string;
      cta: string;
      /** Kleingedrucktes unter dem Knopf */
      note: string;
      features: string[];
    };
    /** Fragen auf der Premium-Seite. Inhaltlich gleich halten mit den Nutzungsbedingungen (Directus, Abschnitt 3) */
    faq: { question: string; answer: string }[];
    /** Überschrift der Vergleichsseite /premium/compare/ (H1), Hervorhebung wie auf der Feature-Seite */
    comparisonTitle: string;
    comparisonTitleHighlight: string;
    comparisonSubtitle: string;
    tableFeature: string;
    tableFree: string;
    tablePremium: string;
    /** Screenreader-Text für Haken und Kreuz */
    tableIncluded: string;
    tableNotIncluded: string;
    /** Vollständige Tabelle auf /premium/compare/; Startseite und /premium zeigen die Karten und detailsLink */
    tableGroups: {
      category: string;
      rows: { name: string; free: string | boolean; premium: string | boolean }[];
    }[];
    detailsLink: string;
    finalCtaText: string;
    finalCtaButton: string;
  };
  featureList: {
    pageTitle: string;
    pageTitleHighlight: string;
    pageSubtitle: string;
    wikiLinkLabel: string;
    inviteButton: string;
    tagFree: string;
    /** Kostenlos, aber mit niedrigeren Limits als Premium (die Limits stehen auf der Karte) */
    tagFreeLimited: string;
    tagPremium: string;
    tagSoon: string;
    groups: {
      category: string;
      features: {
        title: string;
        description: string;
        tag?: 'free' | 'premium' | 'soon';
      }[];
    }[];
  };
  wiki: {
    pageSubtitle: string;
    emptyState: string;
    /** Knopf über der Wiki-Navigation auf schmalen Bildschirmen */
    navToggle: string;
    navLabel: string;
    /** Vor dem Link auf den gleichnamigen Artikel in einer anderen Kategorie (Befehle ↔ Einrichtung) */
    sameTopic: string;
    /** Inhaltsverzeichnis eines Artikels */
    onThisPage: string;
    /** Vor/Zurück am Ende eines Artikels */
    moreArticles: string;
    previous: string;
    next: string;
  };
  /** Startseite: Bilder des Dashboards. Beschriftungen wie im Dashboard selbst. */
  dashboardPreview: {
    heading: string;
    headingHighlight: string;
    subtitle: string;
    viewsLabel: string;
    overview: { label: string; alt: string };
    streamAlerts: { label: string; alt: string };
    autoMod: { label: string; alt: string };
  };
  highlights: {
    heading: string;
    headingHighlight: string;
    subtitle: string;
    card1: {
      title: string;
      subtitle: string;
      description: string;
      mockupGreeting: string;
      mockupLine1: string;
      mockupLine2: string;
      mockupModuleLabel: string;
      mockupModuleValue: string;
      mockupStatusLabel: string;
      mockupStatusValue: string;
      mockupTimestamp: string;
      mockupButton: string;
    };
    card2: { title: string; description: string };
    card3: { title: string; description: string };
    card4: { title: string; description: string };
    fullListLink: string;
  };
  changelog: {
    /** „Zuletzt aktualisiert:“ über den Nutzungsbedingungen */
    lastUpdated: string;
    pageTitle: string;
    subtitle: string;
    emptyState: string;
    archiveLink: string;
    archiveTitle: string;
    backLink: string;
  };
  faq: {
    heading: string;
    headingHighlight: string;
    subtitle: string;
    fallback: { question: string; answer: string }[];
  };
  common: {
    invite: string;
    /** Directus nicht erreichbar */
    unavailableTitle: string;
    unavailable: string;
    retry: string;
    /** Über Rechtstexten, Wiki-Artikeln und Changelog-Einträgen, die es (noch) nicht in der Sprache der Seite gibt */
    englishOnly: string;
  };
  /** Titel und Beschreibungen für Suchmaschinen und Link-Vorschauen (og:/twitter:) */
  meta: {
    /** Kurzbeschreibung im Footer und Standard für Seiten ohne eigene Beschreibung */
    siteDescription: string;
    homeTitle: string;
    /** Beschreibung der Startseite für Suchmaschinen und Link-Vorschauen (~155 Zeichen) */
    homeDescription: string;
    featuresTitle: string;
    features: string;
    premiumTitle: string;
    premium: string;
    compareTitle: string;
    compare: string;
    /** <title> der Changelog-Seite (ohne „| Nexus Bot“) */
    changelogTitle: string;
    changelog: string;
    /** <title> der Wiki-Übersicht (ohne „| Nexus Bot“) */
    wikiTitle: string;
    wiki: string;
    /** {title} = Titel des Artikels; nur wenn der Artikel keine eigene Beschreibung hat */
    wikiArticle: string;
    privacy: string;
    terms: string;
    imprint: string;
  };
  notFound: {
    title: string;
    description: string;
    heading: string;
    text: string;
    homeButton: string;
    docsButton: string;
  };
}