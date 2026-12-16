// English observations are saved verbatim so switching language is reversible.
export const messages={
  'We have met in person.':'Spotykamy się osobiście.',
  'We seem alike.':'Chyba jesteśmy do siebie podobni.',
  'Goodwill is capped at 100.':'Suma dobrych wrażeń ma limit 100 pkt.',
  'A breach of trust still weighs on me.':'Wciąż trudno mi zaufać po tym, co się stało.',
  'No villager in reach.':'W pobliżu nie ma dostępnego mieszkańca.',
  'I lack the energy for this conflict.':'Nie mam dość energii na to starcie.',
  'I need time to calm down.':'Potrzebuję czasu, żeby ochłonąć.',
  'Violence is disabled.':'Przemoc w tym świecie jest wyłączona.',
  'I lost the last of my health in a conflict with another villager.':'Starcie z innym mieszkańcem kosztowało mnie ostatnie punkty zdrowia.',
  'Someone attacked me.':'Ktoś mnie atakuje.',
  'I attacked someone.':'Mam za sobą atak na inną osobę.',
  'The conflict I saw is still on my mind.':'Wciąż myślę o starciu, które rozegrało się na moich oczach.',
  'Friends nearby':'Obecność przyjaciół',
  'Attacked':'Ofiara ataku',
  'Distress after witnessing violence':'Cierpienie po zobaczeniu przemocy',
  'Satisfaction after witnessing violence':'Satysfakcja na widok cudzej krzywdy',
  'Interpersonal violence':'Przemoc między mieszkańcami',
  'I want to understand what I gain or lose when anger shapes my choices.':'Chcę zrozumieć, co zyskuję, a co tracę, kiedy kieruje mną gniew.',
  'How will my actions change the way others feel around me?':'Jak po tym, co robię, inni będą się czuć w moim towarzystwie?',
  'I wonder what kind of neighbor I want to be after today.':'Po dzisiejszym dniu zastanawiam się, jak chcę żyć z sąsiadami.',
  assault:'atak na mieszkańca',Assault:'Atak na mieszkańca',attacked:'doznany atak',witnessedAttack:'zaobserwowany atak',
  'attack villagers':'atakowanie mieszkańców','attacking villagers':'atakowanie mieszkańców'
}
export const patterns=[
  [/^Attacked · −([\d.]+) HP$/,(_,hp)=>'Ofiara ataku · −'+hp.replace('.',',')+' PZ'],
  [/^(.+) attacked me\.$/,'$1 mnie atakuje.'],
  [/^I saw (.+?) attack someone\.$/,'Na moich oczach $1 atakuje inną osobę.'],
  [/^I saw (.+?) attack (.+)\.$/,'Na moich oczach $1 atakuje $2.'],
  [/^I attacked (.+)\.$/,'Atakuję $1.'],
  [/^Attacking (.+)$/,'Atak na $1'],
  [/^(?:(.+?) )?attacked (.+) \(−([\d.]+) HP\)\.$/,(_,a,b,hp)=>(a?a+' ':'')+'atakuje '+b+' (−'+hp.replace('.',',')+' PZ).'],
  [/^(.+) died in a conflict in life (\d+)\.$/,'$1 ginie w starciu z innym mieszkańcem (życie $2).'],
  [/^I feel angry with (.+)\.$/,'Czuję złość na $1.'],
  [/^I would like to see my friend (.+)\.$/,'Chcę się spotkać z bliską mi osobą. To $1.']
]
