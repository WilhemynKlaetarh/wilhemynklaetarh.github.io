-- _includes/image-credits.lua
-- Les noms et les liens viennent de _quarto.yml.

function Pandoc(doc)

  local langue = pandoc.utils.stringify(
    doc.meta.lang or "fr"
  ):lower()

  local anglais = langue:match("^en")
  local vus = {}
  local lignes = pandoc.Blocks({})

  -- 1. Une image appartient à une seule catégorie.

  local function relever(img, galerie)

    local c = img.classes
    local src = img.src:lower():gsub("[?#].*$", "")

    -- Une adaptation peut se trouver dans le
    -- dossier des originaux.

    if c:includes("mlgtraffic-adapted") then
      vus.adaptations = true

    elseif c:includes("mlgtraffic")
        or src:match("^https?://www%.mlgtraffic%.net/")
        or src:match("^https?://mlgtraffic%.net/")
        or ("/" .. src):find("/images/mlgtraffic/", 1, true) then

      vus.originaux = true

    elseif c:includes("creation-by-nc-sa") then
      vus.creations = true

    elseif c:includes("photos-by-nc") or galerie then
      vus.photos = true
    end

  end

  -- 2. Parcourir le corps de la page,
  --    y compris les galeries.

  doc.blocks:walk({

    Image = function(img)
      relever(img, false)
    end,

    Div = function(div)

      if div.classes:includes("photos-by-nc") then

        div.content:walk({
          Image = function(img)
            relever(img, true)
          end
        })

      end

    end

  })

  -- 3. Conserver les liens Markdown fournis
  --    par le YAML.

  local function ajouter(actif, cle, fr, en)

    if not actif then return end

    local credit = doc.meta[cle]

    if not credit or pandoc.utils.stringify(credit) == "" then
      error("Crédit manquant dans _quarto.yml : " .. cle)
    end

    local texte = pandoc.Inlines({
      pandoc.Str(anglais and en or fr)
    })

    texte:insert(pandoc.Space())
    texte:extend(credit)

    lignes:insert(pandoc.Para(texte))

  end

  -- 4. Une ligne par catégorie,
  --    toujours dans le même ordre.

  ajouter(vus.originaux, "mlgtraffic-credit",
    "Illustrations ferroviaires de",
    "Railway illustrations by")

  ajouter(vus.adaptations, "mlgtraffic-credit",
    "Adaptations de Louiliam Clot d’après les dessins de",
    "Adaptations by Louiliam Clot based on drawings by")

  ajouter(vus.photos, "photos-credit",
    "Photographies de",
    "Photographs by")

  ajouter(vus.creations, "creation-credit",
    "Illustrations originales de",
    "Original illustrations by")

  if #lignes > 0 then

    doc.blocks:insert(
      pandoc.Div(
        lignes,
        pandoc.Attr("", {"illustration-credit"})
      )
    )

  end

  return doc

end
