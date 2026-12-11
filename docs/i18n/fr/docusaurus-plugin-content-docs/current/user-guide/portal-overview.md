# Présentation du portail

Le portail Radiant permet de consulter des cas génomiques, d'explorer et d'interpréter leurs variants, et d'accéder à leurs fichiers.

## Les concepts du portail {/* #concepts */}

### Réseaux {/* #networks */}

Le portail est découpé en réseaux. Un réseau est un espace de données privé : ses données sont invisibles depuis les autres réseaux.

Chaque réseau regroupe :

- des organisations, les établissements qui participent au réseau, par exemple un hôpital ou un laboratoire ;
- des membres, les personnes qui ont un compte dans le réseau. Leurs rôles peuvent être limités à certaines organisations ;
- un espace d'administration, où les administrateurs du réseau gèrent les membres, les rôles et les organisations.

```mermaid
flowchart LR
  subgraph A["Réseau A"]
    direction TB
    A1["Organisations<br/>Membres et rôles<br/>Administration"] ~~~ A2[("Données")]
  end
  subgraph B["Réseau B"]
    direction TB
    B1["Organisations<br/>Membres et rôles<br/>Administration"] ~~~ B2[("Données")]
  end
  A x-- "Aucune donnée partagée" --x B
```

Vous ne voyez que les données des réseaux dont vous êtes membre. Le nom du réseau que vous consultez s'affiche en haut à gauche, à côté du logo. Pour passer d'un réseau à l'autre, voir [Changer de réseau](./getting-started/navigate.md#switch-network).

### Les données {/* #data */}

Dans un réseau, les données s'organisent autour des patients et de leurs cas.

- Un patient est une personne dont le génome est analysé. Un patient peut avoir plusieurs cas.
- Un cas regroupe les analyses faites pour un patient, le cas-index, affiché **Proband** dans le portail. Un cas est germinal, germinal familial ou somatique.
- Un cas germinal familial inclut aussi des apparentés du cas-index, par exemple ses parents.
- Chaque patient du cas a un ou plusieurs séquençages.
- Un séquençage produit des variants, SNV ou CNV, et des fichiers.

```mermaid
flowchart TD
  P["Patient (cas-index)"] --> C["Cas<br/>germinal, germinal familial ou somatique"]
  C --> S1["Séquençage du cas-index"]
  C -.-> S2["Séquençages des apparentés<br/>cas germinal familial"]
  S1 --> V["Variants<br/>SNV et CNV"]
  S1 --> F["Fichiers"]
  S2 -.-> V
  S2 -.-> F
```

Vous interprétez un variant dans le contexte d'un cas : le même variant peut être interprété différemment d'un cas à l'autre.

## Ce que vous y trouvez {/* #what-you-find */}

| Section | Contenu |
|---|---|
| **Cas** | La liste des cas auxquels vous avez accès. Chaque cas donne accès à ses variants, SNV et CNV, et à ses fichiers. C'est la page d'accueil du portail. |
| **Archive de fichiers** | Les fichiers produits par les analyses, tous cas confondus. |
| **Admin** | La gestion des membres, des rôles et des organisations du réseau. Visible seulement pour les administrateurs. |

## Voir aussi {/* #see-also */}

- [Se connecter et se déconnecter](./getting-started/sign-in.md)
- [Naviguer dans le portail](./getting-started/navigate.md)
